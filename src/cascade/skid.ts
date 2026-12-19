import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Cascade } from "./plant";

// Display coordinates for the skid. Each level uses its own calibrated span.
// Engineering dimensions and balances live in plant.ts.
type XYZ = [number, number, number];
type Axis = "x" | "y" | "z";
const stations = [-3.15, 0, 3.15];
const decks = [4.36, 2.89, 1.42];
const center = -0.43;
const span = 1.1;
const up = new THREE.Vector3(0, 1, 0);
const vector = (p: XYZ) => new THREE.Vector3(...p);

function pipeCenterline(points: XYZ[]) {
  const line = new THREE.CurvePath<THREE.Vector3>();
  const knots = points.map(vector);
  let start = knots[0];
  for (let i = 1; i < knots.length - 1; i++) {
    const joint = knots[i];
    const a = knots[i - 1].clone().sub(joint);
    const b = knots[i + 1].clone().sub(joint);
    const radius = Math.min(0.15, a.length() * 0.45, b.length() * 0.45);
    const entry = joint.clone().addScaledVector(a.normalize(), radius);
    const exit = joint.clone().addScaledVector(b.normalize(), radius);
    line.add(new THREE.LineCurve3(start, entry));
    line.add(new THREE.QuadraticBezierCurve3(entry, joint, exit));
    start = exit;
  }
  line.add(new THREE.LineCurve3(start, knots[knots.length - 1]));
  return line;
}

export function createRig(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 80);
  const studio = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0.045);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.74;
  studio.dispose();
  generator.dispose();
  const key = new THREE.DirectionalLight(0xfff8ea, 2.5);
  key.position.set(-4, 10, 6);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 25,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.014;
  key.shadow.bias = -0.0003;
  key.shadow.radius = 2;
  const rim = new THREE.DirectionalLight(0xceedff, 1.7);
  rim.position.set(4, 4, -5);
  scene.add(key, rim, new THREE.HemisphereLight(0xf6fbff, 0xcad6e5, 0.8));

  const finish = (color: number, metalness = 0.22, roughness = 0.38) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const frame = finish(0x22394e, 0.56);
  const slate = finish(0x476176, 0.5);
  const stainless = finish(0xb3c4d0, 0.83, 0.27);
  const porcelain = finish(0xdbe5e9, 0.31);
  const rubber = finish(0x101f2a, 0, 0.7);
  const blue = finish(0x1469b7);
  const green = finish(0x008d80);
  const amber = finish(0xe4992b);
  const violet = finish(0x7055ba);
  const copper = finish(0xbd5830, 0.46);
  const ice = finish(0x53bde7, 0.09, 0.22);
  const windowPane = new THREE.MeshStandardMaterial({
    color: 0xbce5f6,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.21,
    metalness: 0.23,
  });
  const water = new THREE.MeshStandardMaterial({
    color: 0x078bcc,
    transparent: true,
    opacity: 0.77,
    depthWrite: false,
    roughness: 0.21,
  });
  const marker = new THREE.MeshBasicMaterial({ color: 0xe0fcff });
  const geometries = new Map<string, THREE.BufferGeometry>();
  function shared(key: string, build: () => THREE.BufferGeometry) {
    if (!geometries.has(key)) geometries.set(key, build());
    return geometries.get(key)!;
  }
  function add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: XYZ,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.castShadow = mesh.receiveShadow =
      !material.transparent && material !== marker;
    scene.add(mesh);
    return mesh;
  }
  function block(
    position: XYZ,
    dimensions: XYZ,
    material: THREE.Material,
    round = 0,
  ) {
    const geometry = shared("b" + dimensions + "-" + round, () =>
      round
        ? new RoundedBoxGeometry(...dimensions, 2, round)
        : new THREE.BoxGeometry(...dimensions),
    );
    return add(geometry, material, position);
  }
  function drum(
    position: XYZ,
    radius: number,
    length: number,
    material: THREE.Material,
    axis: Axis = "y",
  ) {
    const geometry = shared(
      "d" + radius + "-" + length,
      () =>
        new THREE.CylinderGeometry(
          radius,
          radius,
          length,
          radius > 0.3 ? 64 : 24,
        ),
    );
    const mesh = add(geometry, material, position);
    if (axis === "z") mesh.rotation.x = Math.PI / 2;
    if (axis === "x") mesh.rotation.z = Math.PI / 2;
    return mesh;
  }
  function band(
    position: XYZ,
    radius: number,
    thickness: number,
    material: THREE.Material,
  ) {
    const geometry = shared(
      "r" + radius + "-" + thickness,
      () => new THREE.TorusGeometry(radius, thickness, 10, 64),
    );
    const mesh = add(geometry, material, position);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function tube(points: XYZ[], radius: number, material: THREE.Material) {
    const curve = pipeCenterline(points);
    add(
      new THREE.TubeGeometry(
        curve,
        Math.ceil(curve.getLength() * 16) + points.length * 4,
        radius,
        12,
        false,
      ),
      material,
      [0, 0, 0],
    );
    return curve;
  }

  // Common welded plinth, rubber isolation pads and stainless drip tray.
  block([0, 0.17, 0], [10.42, 0.22, 3.86], frame, 0.075);
  block([0, 0.293, 0], [10.28, 0.048, 3.71], stainless, 0.023);
  block([0, 0.327, 0], [10.12, 0.032, 3.55], slate);
  for (const x of [-4.78, 0, 4.78])
    for (const z of [-1.55, 1.55]) {
      drum([x, 0.035, z], 0.14, 0.07, rubber);
      drum([x, 0.078, z], 0.09, 0.035, stainless);
    }
  for (const x of [-3.5, 3.5]) {
    block([x, 0.17, 1.932], [0.78, 0.116, 0.018], rubber, 0.008);
    block([x, 0.17, 1.944], [0.62, 0.048, 0.01], slate);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShadowMaterial({ opacity: 0.13 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  function mast(x: number, y: number) {
    const z = -1.39;
    block([x, 0.396, z], [1.06, 0.106, 0.68], frame, 0.03);
    for (const dx of [-0.42, 0.42])
      for (const dz of [-0.235, 0.235])
        drum([x + dx, 0.47, z + dz], 0.052, 0.047, stainless);
    block([x, (y + 0.43) / 2, z], [0.72, y - 0.43, 0.37], frame, 0.048);
    block([x, (y + 0.46) / 2, z - 0.19], [0.45, y - 0.61, 0.025], slate);
    for (const dx of [-0.32, 0.32]) {
      block(
        [x + dx, (y + 0.46) / 2, z + 0.18],
        [0.048, y - 0.52, 0.048],
        stainless,
      );
      block([x + dx, y - 0.137, -0.79], [0.12, 0.15, 1.19], slate, 0.025);
      block(
        [x + dx, y - 0.45, -0.86],
        [0.088, 0.125, 0.98],
        frame,
        0.018,
      ).rotation.x = -0.74;
    }
    block([x, y - 0.062, -0.94], [1.02, 0.105, 1.01], stainless, 0.026);
  }

  const anchors: THREE.Vector3[] = [];
  const contents: THREE.Mesh[] = [];
  const surfaces: THREE.Mesh[] = [];
  const heaters: THREE.Mesh[] = [];
  // Open viewing cylinders with spun collars, tie rods, heater wells and level scales.
  stations.forEach((x, i) => {
    const y = decks[i],
      z = center,
      top = y + span;
    mast(x, y);
    drum([x, y - 0.045, z], 0.691, 0.105, stainless);
    drum([x, y + 0.018, z], 0.68, 0.048, frame);
    band([x, top, z], 0.638, 0.048, stainless);
    band([x, top - 0.069, z], 0.648, 0.024, frame);
    const shell = add(
      shared(
        "jacket",
        () => new THREE.CylinderGeometry(0.65, 0.65, span, 64, 1, true),
      ),
      windowPane,
      [x, y + span / 2, z],
    );
    shell.renderOrder = 3;
    const body = drum([x, y, z], 0.627, 1, water);
    body.renderOrder = 1;
    contents.push(body);
    surfaces.push(drum([x, y, z], 0.628, 0.012, ice));
    for (const dx of [-0.5, 0.5])
      for (const dz of [-0.432, 0.432]) {
        drum([x + dx, y + span / 2, z + dz], 0.019, span, stainless);
        drum([x + dx, top + 0.022, z + dz], 0.042, 0.052, slate);
      }
    // A narrow ladder scale leaves the central sight area unobstructed.
    block(
      [x + 0.324, y + 0.55, z + 0.584],
      [0.135, 0.96, 0.032],
      frame,
      0.013,
    ).rotation.y = 0.49;
    for (let j = 0; j <= 10; j++) {
      const w = j % 5 === 0 ? 0.119 : 0.068;
      block(
        [x + 0.33, y + 0.12 + j * 0.086, z + 0.604],
        [w, 0.018, 0.016],
        porcelain,
      ).rotation.y = 0.49;
    }
    tube(
      [
        [x - 0.22, y + 0.215, z + 0.65],
        [x - 0.22, y + 0.215, z - 0.29],
        [x - 0.06, y + 0.215, z - 0.29],
        [x - 0.06, y + 0.215, z + 0.62],
      ],
      0.029,
      copper,
    );
    drum([x - 0.145, y + 0.215, z + 0.64], 0.128, 0.126, stainless, "z");
    heaters.push(
      drum([x - 0.145, y + 0.215, z + 0.728], 0.098, 0.069, copper, "z"),
    );
    drum([x - 0.34, top - 0.43, z - 0.26], 0.023, 0.96, stainless);
    block(
      [x - 0.34, top + 0.028, z - 0.41],
      [0.134, 0.055, 0.37],
      slate,
      0.015,
    );
    drum([x - 0.34, top + 0.123, z - 0.26], 0.094, 0.137, frame);
    drum([x - 0.34, top + 0.202, z - 0.26], 0.095, 0.028, green);
    anchors.push(new THREE.Vector3(x + 0.16, top + (i === 0 ? 0.74 : 1.05), z));
  });

  // Foreground reservoir. The cooling circuit stays separate from the process water.
  const poolZ = 1.03,
    poolBottom = 0.39,
    poolSpan = 0.71;
  block([0, 0.368, poolZ], [4, 0.064, 1.28], frame, 0.03);
  const bath = block([0, poolBottom, poolZ], [3.84, 1, 1.12], water, 0.072);
  bath.renderOrder = 1;
  contents.push(bath);
  surfaces.push(block([0, poolBottom, poolZ], [3.84, 0.014, 1.12], ice));
  block(
    [0, poolBottom + poolSpan / 2, poolZ],
    [3.93, poolSpan, 1.21],
    windowPane,
    0.072,
  ).renderOrder = 3;
  for (const sign of [-1, 1]) {
    block([0, 1.102, poolZ + sign * 0.6], [4, 0.094, 0.076], stainless, 0.023);
    block([sign * 1.96, 1.102, poolZ], [0.076, 0.094, 1.19], stainless, 0.025);
    for (const dz of [-0.585, 0.585])
      block([sign * 1.94, 0.73, poolZ + dz], [0.085, 0.7, 0.085], slate, 0.02);
  }
  anchors.push(new THREE.Vector3(0, 1.605, 1.29));
  const coil: XYZ[] = [[1.96, 0.51, 1.45]];
  for (let turn = 0; turn < 4; turn++) {
    const z = 1.45 - 0.22 * turn;
    coil.push([turn % 2 === 0 ? -1.54 : 1.54, 0.51, z]);
    if (turn !== 3) coil.push([turn % 2 === 0 ? -1.54 : 1.54, 0.51, z - 0.22]);
  }
  coil.push([1.96, 0.51, 0.79]);
  tube(coil, 0.036, violet);
  for (const z of [0.79, 1.45])
    tube(
      [
        [1.96, 0.51, z],
        [3.75, 0.51, z],
      ],
      0.041,
      violet,
    );

  // End-suction pump, motor fins and discharge union.
  block([-3.59, 0.393, 1.03], [1.61, 0.1, 0.81], frame, 0.03);
  block([-3.69, 0.49, 1.03], [1.15, 0.13, 0.47], slate, 0.03);
  drum([-3.79, 0.751, 1.03], 0.275, 0.88, blue, "x");
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    block(
      [-3.82, 0.751 + 0.284 * Math.cos(a), 1.03 + 0.284 * Math.sin(a)],
      [0.66, 0.044, 0.032],
      slate,
    ).rotation.x = a;
  }
  drum([-4.24, 0.751, 1.03], 0.288, 0.084, frame, "x");
  drum([-3.326, 0.751, 1.03], 0.224, 0.145, stainless, "x");
  drum([-3.108, 0.751, 1.03], 0.353, 0.313, blue, "x");
  drum([-2.945, 0.751, 1.03], 0.261, 0.066, stainless, "x");
  block([-3.85, 1.105, 1.03], [0.353, 0.17, 0.38], frame, 0.04);
  const pumpLamp = block([-3.85, 1.108, 1.229], [0.185, 0.048, 0.025], rubber);
  tube(
    [
      [-1.956, 0.578, 1.03],
      [-2.49, 0.578, 1.03],
      [-2.49, 0.751, 1.03],
      [-2.924, 0.751, 1.03],
    ],
    0.084,
    blue,
  );
  for (const x of [-2.85, -2.74])
    drum([x, 0.751, 1.03], 0.141, 0.049, stainless, "x");

  // Compact air-cooled package, fan shroud, return grille and status strip.
  const fanX = 4.355,
    fanZ = 1.012;
  block([fanX, 0.426, fanZ], [1.14, 0.16, 1.14], frame, 0.04);
  block([fanX, 0.979, fanZ], [1.232, 1.024, 1.156], porcelain, 0.08);
  block([fanX, 1.321, 1.595], [1.055, 0.158, 0.038], frame, 0.019);
  const coolerLamp = block(
    [fanX + 0.345, 1.321, 1.62],
    [0.21, 0.06, 0.026],
    rubber,
  );
  for (let j = 0; j < 7; j++)
    block([fanX, 0.625 + 0.081 * j, 1.592], [0.957, 0.038, 0.024], slate, 0.01);
  drum([fanX, 1.494, fanZ], 0.46, 0.024, frame);
  for (let j = 1; j <= 5; j++)
    band([fanX, 1.541, fanZ], 0.082 * j, 0.009, stainless);
  for (let j = 0; j < 3; j++)
    block([fanX, 1.551, fanZ], [0.87, 0.018, 0.019], slate).rotation.y =
      (Math.PI * j) / 3;
  drum([fanX, 1.548, fanZ], 0.091, 0.047, violet);
  block([3.745, 0.95, fanZ], [0.033, 0.885, 1.055], violet);

  function meter(position: XYZ, axis: Axis) {
    const [x, y, z] = position;
    drum(position, 0.122, 0.298, blue, axis);
    for (const offset of [-0.17, 0.17]) {
      drum(
        [
          x + (axis === "x" ? offset : 0),
          y + (axis === "y" ? offset : 0),
          z + (axis === "z" ? offset : 0),
        ],
        0.148,
        0.053,
        stainless,
        axis,
      );
    }
    const headY = axis === "y" ? y : y + 0.196;
    const headZ = axis === "y" ? z + 0.178 : z;
    if (axis !== "y") drum([x, y + 0.102, z], 0.048, 0.17, stainless);
    block([x, headY, headZ], [0.237, 0.184, 0.18], frame, 0.033);
    block([x, headY, headZ + 0.09], [0.164, 0.083, 0.015], ice);
  }

  const indicators: Array<{ ring: THREE.Mesh; closed: number }> = [];
  function outletValve(x: number, y: number, z: number) {
    drum([x, y, z], 0.134, 0.353, green, "x");
    for (const s of [-1, 1]) {
      drum([x + s * 0.18, y, z], 0.152, 0.041, stainless, "x");
      drum([x + s * 0.085, y + 0.233, z], 0.019, 0.248, stainless);
    }
    drum([x, y + 0.224, z], 0.033, 0.263, stainless);
    indicators.push({
      ring: drum([x, y + 0.164, z], 0.075, 0.042, amber),
      closed: y + 0.164,
    });
    drum([x, y + 0.39, z], 0.154, 0.142, frame);
    drum([x, y + 0.479, z], 0.16, 0.052, green);
    drum([x, y + 0.523, z], 0.125, 0.039, slate);
  }
  const levers: THREE.Mesh[] = [];
  type Flow = ReturnType<typeof readFlows>;
  function readFlows(p: Cascade) {
    const { feed, main, extra } = p.flow;
    return [feed, ...main, ...extra.slice(0, 2)];
  }
  const circuits: Array<(q: Flow, depths: number[], time: number) => void> = [];
  // Small moving collars show direction. The free streams end at the receiving surface.
  function line(
    index: number,
    points: XYZ[],
    bore: number,
    paint: THREE.Material,
    receiver: number,
  ) {
    const path = tube(points, bore, paint);
    const [x, y, z] = points[points.length - 1];
    drum([x, y + 0.026, z], bore * 1.24, 0.054, stainless);
    const jet = drum([x, y, z], bore * 0.64, 1, ice);
    const count = Math.ceil(path.getLength() / 1.55);
    const rings = Array.from({ length: count }, () =>
      drum([0, 0, 0], bore * 1.065, 0.077, marker),
    );
    circuits.push((flows, depths, time) => {
      const q = flows[index],
        fall = y - depths[receiver];
      jet.visible = q > 0 && fall > 0;
      jet.scale.set(
        Math.min(1, Math.sqrt(q)),
        Math.max(0.001, fall),
        Math.min(1, Math.sqrt(q)),
      );
      jet.position.y = y - fall / 2;
      rings.forEach((ring, k) => {
        ring.visible = q > 0;
        if (!ring.visible) return;
        const u = ((time * (index >= 4 ? 0.45 : 0.8) + k) / count) % 1;
        ring.position.copy(path.getPoint(u));
        ring.quaternion.setFromUnitVectors(up, path.getTangent(u));
      });
    });
  }
  // Supply riser and two parallel transfer paths on each upper stage.
  line(
    0,
    [
      [-3.1, 1, 1.03],
      [-3.1, 1.32, 1.03],
      [-4.63, 1.32, 1.03],
      [-4.63, 1.32, center],
      [-4.63, 5.755, center],
      [-3.418, 5.755, center],
      [-3.418, 5.575, center],
    ],
    0.071,
    blue,
    0,
  );
  meter([-4.63, 2.84, center], "y");
  for (const h of [1.88, 3.72]) {
    block([-4.63, h, -0.9], [0.081, 0.092, 0.98], slate);
    drum([-4.63, h, center], 0.099, 0.095, stainless);
  }
  block([-4.63, 2.132, -1.413], [0.14, 3.58, 0.14], frame, 0.017);
  block([-4.63, 0.38, -1.413], [0.42, 0.08, 0.42], stainless);
  for (let i = 0; i < 2; i++) {
    const x = stations[i],
      y = decks[i],
      next = stations[i + 1];
    const run = y - 0.182,
      front = -0.065;
    line(
      i + 1,
      [
        [x, y - 0.06, front],
        [x, run, front],
        [next - 0.19, run, front],
        [next - 0.19, run - 0.088, front],
      ],
      0.068,
      green,
      i + 1,
    );
    meter([x + 0.945, run, front], "x");
    outletValve(x + 1.875, run, front);
    // Take off before the meter so the bypass remains connected at low level.
    const branchY = y + 0.247;
    drum([x + 0.65, run, front], 0.093, 0.112, stainless, "x");
    line(
      i + 4,
      [
        [x + 0.65, run, front],
        [x + 0.65, run, -0.683],
        [x + 0.65, branchY, -0.683],
        [next + 0.183, branchY, -0.683],
        [next + 0.183, y - 0.236, -0.683],
      ],
      0.039,
      amber,
      i + 1,
    );
    drum([x + 1.36, branchY, -0.683], 0.091, 0.21, stainless, "x");
    drum([x + 1.36, branchY + 0.08, -0.683], 0.027, 0.19, slate);
    levers.push(
      block(
        [x + 1.36, branchY + 0.184, -0.683],
        [0.405, 0.048, 0.084],
        amber,
        0.018,
      ),
    );
  }
  line(
    3,
    [
      [3.15, 1.4, center],
      [3.15, 1.266, center],
      [3.15, 1.266, 1.04],
      [1.49, 1.266, 1.04],
      [1.49, 1.163, 1.04],
    ],
    0.068,
    green,
    3,
  );
  meter([3.15, 1.266, 0.59], "z");
  outletValve(2.373, 1.266, 1.04);

  const activeHeat = finish(0xff763e);
  activeHeat.emissive.setHex(0xff4100);
  const runLight = new THREE.MeshBasicMaterial({ color: 0x35e6bd });
  const coldLight = new THREE.MeshBasicMaterial({ color: 0xb591ff });
  // Fit against the actual stepped silhouette instead of an enclosing cube.
  const limits: THREE.Vector3[] = [];
  for (const x of [-5.25, 5.25])
    for (const z of [-1.96, 1.96]) {
      limits.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 1.62, z));
    }
  for (const [i, x] of stations.entries())
    for (const dx of [-0.83, 0.83])
      for (const z of [-1.66, 0.32]) {
        limits.push(new THREE.Vector3(x + dx, decks[i] + 1.78, z));
      }
  limits.push(new THREE.Vector3(-4.79, 5.95, center));
  let width = 0,
    height = 0;
  const origin = new THREE.Vector3(0, 2.75, 0);
  return {
    draw(
      plant: Cascade,
      yaw: number,
      pitch: number,
      zoom: number,
      reduced: boolean,
    ) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return [];
      if (width !== w || height !== h) {
        renderer.setSize(w, h, false);
        width = w;
        height = h;
      }
      const levels = plant.levels,
        powers = plant.power,
        flows = readFlows(plant);
      const depths = levels.map((level, i) => {
        const base = i === 3 ? poolBottom : decks[i];
        const depth = i === 3 ? (poolSpan * level) / 400 : (span * level) / 465;
        const body = contents[i],
          top = surfaces[i];
        body.visible = top.visible = depth > 0.00001;
        body.scale.y = Math.max(0.00001, depth);
        body.position.y = base + depth / 2;
        top.position.y = base + depth;
        return top.position.y;
      });
      indicators.forEach(({ ring, closed }, i) => {
        ring.position.y = closed + plant.valve[i] * 0.00133;
        heaters[i].material = powers[i] > 0 ? activeHeat : copper;
      });
      levers.forEach(
        (lever, i) => (lever.rotation.y = plant.bypass[i] ? 0 : Math.PI / 2),
      );
      coolerLamp.material =
        powers[3] < 0 ? coldLight : plant.chillerEnabled ? violet : rubber;
      pumpLamp.material = flows[0] > 0 ? runLight : rubber;
      for (const animate of circuits)
        animate(flows, depths, reduced ? 0 : plant.time);

      camera.position
        .setFromSphericalCoords(18, Math.PI / 2 - pitch, yaw)
        .add(origin);
      camera.lookAt(origin);
      camera.updateMatrixWorld();
      const bounds = new THREE.Box3();
      for (const p of limits)
        bounds.expandByPoint(p.clone().applyMatrix4(camera.matrixWorldInverse));
      const mid = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const scale = (Math.max(size.x / w, size.y / h) * 1.095) / zoom;
      camera.left = mid.x - (scale * w) / 2;
      camera.right = mid.x + (scale * w) / 2;
      camera.top = mid.y + (scale * h) / 2;
      camera.bottom = mid.y - (scale * h) / 2;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      return anchors.map((a) => {
        const p = a.clone().project(camera);
        return [(p.x + 1) * 0.5 * w, (1 - p.y) * 0.5 * h, p.z] as const;
      });
    },
    dispose() {
      const mats = new Set<THREE.Material>([activeHeat, runLight, coldLight]);
      const shapes = new Set<THREE.BufferGeometry>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          shapes.add(obj.geometry);
          mats.add(obj.material);
        }
      });
      mats.forEach((m) => m.dispose());
      shapes.forEach((g) => g.dispose());
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
