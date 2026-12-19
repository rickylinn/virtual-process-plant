import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Point } from "../recording/history";

import { pivot, tankLevel, worldY as vertical, type Projection } from "./orbit";

const center = pivot.x;
const bottom = tankLevel(0);
const radius = 90;
const tau = Math.PI * 2;

export function createTankScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setSize(1480, 610, false);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(
    -pivot.x,
    740 - pivot.x,
    pivot.y,
    pivot.y - 305,
    1,
    1800,
  );
  const target = new THREE.Vector3(center, vertical(pivot.y), 0);

  // Precompute the lighting once. No external textures or per-frame shadow maps.
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.035);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.78;
  room.dispose();
  generator.dispose();
  const key = new THREE.DirectionalLight(0xfffaf2, 1.32);
  key.position.set(-3, 6, 4);
  scene.add(key, new THREE.HemisphereLight(0xe6f3ff, 0x8ba6bc, 1.05));

  function finish(color: number, metalness = 0.72, roughness = 0.31) {
    return new THREE.MeshStandardMaterial({ color, metalness, roughness });
  }
  const steel = finish(0xb7c5d0, 0.46, 0.48);
  const bright = finish(0xdde6ed, 0.58, 0.39);
  const graphite = finish(0x465c70, 0.28, 0.58);
  const valve = finish(0x0c9384, 0.22, 0.46);
  const lining = finish(0xbdcedc, 0.16, 0.63);
  lining.side = THREE.BackSide;
  const hardware = new THREE.Group();
  scene.add(hardware);

  function mesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z = 0,
  ) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, vertical(y), z);
    hardware.add(part);
    return part;
  }
  function cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    material: THREE.Material,
    sideways = false,
  ) {
    const part = mesh(
      new THREE.CylinderGeometry(r, r, h, 64),
      material,
      x,
      y,
      z,
    );
    if (sideways) part.rotation.z = Math.PI / 2;
    return part;
  }
  // A single satin collar and a recessed inner edge frame the open top.
  const collar = mesh(
    new THREE.CylinderGeometry(97, 97, 8, 96, 1, true),
    steel.clone(),
    center,
    71,
  );
  collar.material.side = THREE.DoubleSide;
  const lip = mesh(new THREE.RingGeometry(89, 97, 96), bright, center, 67);
  lip.rotation.x = -Math.PI / 2;
  const innerRim = graphite.clone();
  innerRim.side = THREE.BackSide;
  mesh(
    new THREE.CylinderGeometry(89, 89, 9, 96, 1, true),
    innerRim,
    center,
    71,
  );
  const start = 1.12;
  const shellHeight = -vertical(166);
  const wall = (r: number) =>
    new THREE.CylinderGeometry(
      r,
      r,
      shellHeight,
      112,
      1,
      true,
      start,
      tau - 2 * start,
    );
  mesh(wall(95), steel, center, 155);
  mesh(wall(92), lining, center, 155);
  for (const direction of [-1, 1]) {
    cylinder(
      center + direction * 93 * Math.sin(start),
      155,
      93 * Math.cos(start),
      2.8,
      shellHeight,
      bright,
    );
  }
  // Flat base and four short square steel supports.
  cylinder(center, 237, 0, 96, 10, steel);
  cylinder(center, 242, 0, 94, 3, graphite);
  cylinder(center, 232.6, 0, 91, 1, lining.clone()).material.side =
    THREE.FrontSide;
  for (const x of [-67, 67]) {
    for (const z of [-40, 40]) {
      mesh(new THREE.BoxGeometry(16, 34, 16), steel, center + x, 259, z);
      mesh(new THREE.BoxGeometry(27, 4, 25), graphite, center + x, 276, z);
    }
  }
  // Soft contact shadow on the floor beneath the supports.
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, "rgba(13,39,60,.22)");
  gradient.addColorStop(0.62, "rgba(13,39,60,.12)");
  gradient.addColorStop(1, "rgba(13,39,60,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.CanvasTexture(shadowCanvas);
  const floor = mesh(
    new THREE.PlaneGeometry(280, 198),
    new THREE.MeshBasicMaterial({
      map: shadow,
      transparent: true,
      depthWrite: false,
    }),
    center,
    282,
  );
  floor.rotation.x = -Math.PI / 2;

  // Cylindrical water column. Vertex colors add depth without changing the fill height.
  const volume = new THREE.CylinderGeometry(radius, radius, 1, 112, 1, true);
  const colors = [];
  const positions = volume.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const tint = new THREE.Color(positions.getY(i) > 0 ? 0x64bde9 : 0x267fbf);
    tint.multiplyScalar(0.74 + (0.26 * Math.abs(positions.getZ(i))) / radius);
    colors.push(tint.r, tint.g, tint.b);
  }
  volume.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const water = mesh(
    volume,
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    center,
    bottom,
  );
  const surface = mesh(
    new THREE.CircleGeometry(radius, 112),
    finish(0x71c8ed, 0.08, 0.36),
    center,
    bottom,
  );
  surface.rotation.x = -Math.PI / 2;
  const edge = mesh(
    new THREE.TorusGeometry(radius, 0.8, 8, 112),
    new THREE.MeshBasicMaterial({ color: 0xb8f4ff }),
    center,
    bottom,
  );
  edge.rotation.x = -Math.PI / 2;
  const glass = mesh(
    new THREE.CylinderGeometry(
      91,
      91,
      shellHeight,
      80,
      1,
      true,
      -start,
      2 * start,
    ),
    new THREE.MeshStandardMaterial({
      color: 0xbde9ff,
      metalness: 0.24,
      roughness: 0.28,
      opacity: 0.09,
      transparent: true,
      depthWrite: false,
    }),
    center,
    155,
  );
  glass.renderOrder = 2;

  // Feed elbow, pipe connections, valve trim and diaphragm actuator.
  const bend = new THREE.CurvePath<THREE.Vector3>();
  const at = (x: number, y: number) => new THREE.Vector3(x, vertical(y), 0);
  const line = (x: number, y: number, x2: number, y2: number) =>
    bend.add(new THREE.LineCurve3(at(x, y), at(x2, y2)));
  const elbow = (
    x: number,
    y: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
  ) =>
    bend.add(new THREE.QuadraticBezierCurve3(at(x, y), at(cx, cy), at(x2, y2)));
  line(36, 76, 215, 76);
  elbow(215, 76, 226, 76, 226, 65);
  elbow(226, 65, 226, 52, 239, 52);
  line(239, 52, 302, 52);
  elbow(302, 52, 314, 52, 314, 64);
  line(314, 64, 314, 83);
  mesh(new THREE.TubeGeometry(bend, 140, 6, 24, false), steel, 0, 0);
  cylinder(314, 81, 0, 10, 6, graphite);
  cylinder(314, 78, 0, 10, 3, bright);
  cylinder(570, 222, 0, 6.5, 242, steel, true);
  for (const [x, y] of [
    [119, 76],
    [181, 76],
    [506, 222],
    [664, 222],
  ]) {
    cylinder(x, y, 0, 10, 7, graphite, true);
    for (const offset of [-3, 3])
      cylinder(x + offset, y, 0, 11, 2, bright, true);
  }
  cylinder(150, 76, 0, 11, 54, valve, true);
  mesh(new THREE.SphereGeometry(16, 32, 20), valve, 150, 76).scale.y = 0.9;
  cylinder(150, 61, 0, 9, 8, graphite);
  cylinder(150, 52, 0, 3, 14, bright);
  const travel = cylinder(150, 52, 0, 6, 3, valve);
  cylinder(150, 46, 0, 19, 4, graphite);
  mesh(new THREE.SphereGeometry(18, 32, 16), valve, 150, 44).scale.y = 0.48;
  const jet = cylinder(
    314,
    90,
    0,
    1,
    1,
    new THREE.MeshBasicMaterial({
      color: 0x39baf3,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const waves = [0, 1].map(() => {
    const wave = mesh(
      new THREE.TorusGeometry(1, 0.043, 6, 48),
      new THREE.MeshBasicMaterial({
        color: 0xe1faff,
        transparent: true,
        depthWrite: false,
      }),
      314,
      0,
    );
    wave.rotation.x = -Math.PI / 2;
    return wave;
  });

  return {
    draw(point: Point, animated: boolean, view: Projection) {
      const { direction, zoom } = view;
      camera.position
        .set(direction.x, direction.y, direction.z)
        .multiplyScalar(850)
        .add(target);
      camera.lookAt(target);
      if (camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      const level = tankLevel(point.pv);
      const depth = vertical(level) - vertical(bottom);
      water.visible = surface.visible = edge.visible = point.pv > 0;
      water.scale.y = Math.max(0.001, depth);
      water.position.y = vertical(bottom) + depth / 2;
      edge.position.y = surface.position.y = vertical(level);
      travel.position.y = vertical(56 - point.mv * 0.09);
      jet.visible = point.inlet > 0 && level > 83;
      const width = Math.min(5.6, Math.sqrt(point.inlet) * 1.2);
      jet.scale.set(
        width,
        Math.max(0.01, vertical(82) - vertical(level)),
        width,
      );
      jet.position.y = vertical((82 + level) / 2);
      waves.forEach((wave, i) => {
        const phase = ((animated ? point.time * 0.85 : 0.24) + i * 0.5) % 1;
        wave.visible = jet.visible && water.visible;
        wave.position.y = vertical(level) - vertical(0.8);
        wave.scale.setScalar(6 + phase * 23);
        (wave.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - phase);
      });
      renderer.render(scene, camera);
    },
    dispose() {
      const materials = new Set<THREE.Material>();
      for (const part of hardware.children) {
        if (part instanceof THREE.Mesh) {
          part.geometry.dispose();
          materials.add(part.material);
        }
      }
      for (const material of materials) material.dispose();
      shadow.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
