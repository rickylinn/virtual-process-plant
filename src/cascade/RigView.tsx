import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut, Workflow, Tags } from "lucide-react";
import { Options } from "../components/Inputs";
import { tanks, names, ids, type Cascade } from "./plant";
import type { createRig } from "./skid";
type Props = { plant: Cascade; selected: number; select: (i: number) => void };
function Pipe({
  d,
  q,
  color = "var(--teal)",
}: {
  d: string;
  q: number;
  color?: string;
}) {
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={d} stroke={color} opacity={q ? 1 : 0.32} strokeWidth="6" />
      {q > 0 && (
        <path
          d={d}
          stroke="#fff"
          strokeOpacity=".85"
          strokeWidth="2"
          strokeDasharray="9 20"
          className="stream"
          style={{ animationDuration: Math.max(0.18, 1.12 / q) + "s" }}
        />
      )}
    </g>
  );
}
function Diagram({ plant: p, selected, select }: Props) {
  const h = p.levels,
    { feed, main, extra } = p.flow,
    power = p.power;
  const xs = [126, 404, 682, 149],
    ys = [46, 113, 180, 310];
  const water = (i: number) =>
    ys[i] + (i === 3 ? 76 : 113) * (1 - h[i] / (i === 3 ? 400 : 465));
  return (
    <svg
      className={"rig-drawing " + (p.running ? "" : "paused")}
      viewBox="0 0 920 412"
      role="img"
      aria-label="Recirculating pump feeds three gravity tanks and a return reservoir"
    >
      <defs>
        <linearGradient id="cascade-water" x2="0" y2="1">
          <stop stopColor="#75caee" />
          <stop offset="1" stopColor="#338bd2" />
        </linearGradient>
      </defs>
      <Pipe d="M149 364H48V26H149V50" color="var(--blue)" q={feed} />
      <g transform="translate(48 266)">
        <circle
          r="21"
          fill="var(--panel)"
          stroke="var(--blue)"
          strokeWidth="3"
        />
        <path
          d="M0 -18L15 10H-15Z"
          fill={feed ? "var(--blue)" : "var(--muted)"}
        />
        <text x="32" y="5" fontWeight="650">
          P-101
        </text>
      </g>
      <g transform="translate(48 201)">
        <circle
          r="17"
          fill="var(--panel)"
          stroke="var(--blue)"
          strokeWidth="2"
        />
        <text textAnchor="middle" y="5" fontSize="13">
          FT
        </text>
        <text x="28" y="-4" fontWeight="650">
          FT-IN
        </text>
        <text x="28" y="16" fill="var(--blue)" fontWeight="650">
          {feed.toFixed(2)} m³/h
        </text>
      </g>
      {tanks.map((i) => {
        const x = xs[i] + 78,
          y = ys[i] + 113;
        const end =
          i === 2
            ? "H481V294H363V310"
            : `H${x + 166}V${y - 60}H${x + 218}V${y - 45}`;
        const mx = i === 2 ? 712 : x + 53,
          my = i === 2 ? 359 : y + 45;
        const vx = i === 2 ? 565 : x + 127;
        return (
          <g key={i}>
            <Pipe d={`M${x} ${y}v15`} q={main[i] + extra[i]} />
            <Pipe d={`M${x} ${y + 15}V${my}${end}`} q={main[i]} />
            {i < 2 && (
              <>
                <Pipe
                  d={`M${x} ${y + 15}H${x + 93}V${y - 74}H${x + 251}V${y - 45}`}
                  q={extra[i]}
                  color="#ce842c"
                />
                <g transform={`translate(${x + 93} ${y - 33})`}>
                  <path
                    d="M-9 -11H9L-9 11H9Z"
                    fill={p.bypass[i] ? "#ed992e" : "var(--panel)"}
                    stroke="#bb7520"
                    strokeWidth="2"
                  />
                  <text x="15" y="5" fill="var(--orange)">
                    BV-{ids[i]}
                  </text>
                </g>
              </>
            )}
            <g transform={`translate(${mx} ${my})`} textAnchor="middle">
              <circle
                r="16"
                fill="var(--panel)"
                stroke="var(--teal)"
                strokeWidth="2"
              />
              <text y="5" fontSize="13">
                FT
              </text>
              <text y="35" fontWeight="600">
                {main[i].toFixed(2)} m³/h
              </text>
            </g>
            <g transform={`translate(${vx} ${my})`} textAnchor="middle">
              <path d="M-14 -10L14 10V-10L-14 10Z" fill="var(--teal)" />
              <path
                d="M0 0V-16M-9 -16H9"
                stroke="var(--teal)"
                strokeWidth="3"
              />
              <text y="-25" fontWeight="600">
                V-{ids[i]}
              </text>
              <text y="35">{p.valve[i].toFixed(0)}%</text>
            </g>
          </g>
        );
      })}
      {names.map((name, i) => {
        const x = xs[i],
          y = ys[i],
          w = i === 3 ? 284 : 126,
          b = i === 3 ? 76 : 113;
        return (
          <g
            key={i}
            transform={`translate(${x} ${y})`}
            onClick={() => select(i)}
            style={{ cursor: "pointer" }}
          >
            <rect width={w} height={b} rx="3" fill="var(--tank-liner)" />
            <rect
              x="2"
              y={water(i) - y}
              width={w - 4}
              height={Math.max(0, b - water(i) + y)}
              fill="url(#cascade-water)"
            />
            <path
              d={`M0 0V${b}H${w}V0`}
              stroke={selected === i ? "var(--teal)" : "var(--soft)"}
              strokeWidth="4"
              fill="none"
            />
            {Array.from({ length: 9 }, (_, n) => (
              <path
                key={n}
                d={`M${w - 3} ${(b * (n + 1)) / 10}h${n === 4 ? -15 : -8}`}
                stroke="var(--soft)"
                strokeWidth="1.5"
              />
            ))}
            {i < 3 && (
              <path
                d={`M-8 ${b * (1 - p.target[i] / 465)}h${w + 16}`}
                stroke="#e77c0c"
                strokeWidth="2.5"
                strokeDasharray="7 4"
              />
            )}
            <text x={w / 2} y="-11" textAnchor="middle" fontWeight="700">
              {i === 3 ? "Reservoir" : name}
            </text>
            <g
              transform={`translate(${w / 2} ${b * 0.62})`}
              textAnchor="middle"
            >
              <rect
                x="-44"
                y="-21"
                width="88"
                height="42"
                rx="4"
                fill="#17344e"
                opacity=".92"
              />
              <text y="-3" fill="#fff" fontWeight="660">
                {h[i].toFixed(1)} mm
              </text>
              <text y="14" fill="#cce8ff" fontSize="13">
                {p.volume[i] > 1e-8 ? p.temp[i].toFixed(1) + " °C" : "Dry"}
              </text>
            </g>
            {i < 3 && (
              <path
                d="M9 98h34"
                stroke={power[i] ? "#e65127" : "#728397"}
                strokeWidth="4"
              />
            )}
            {i === 3 && (
              <>
                <text
                  x="39"
                  y="24"
                  textAnchor="middle"
                  fontWeight="650"
                  fontSize="14"
                  fill={p.chillerEnabled ? "var(--purple)" : "var(--soft)"}
                >
                  Chiller
                </text>
                <path
                  d="M12 37h54v9H12v9h54v9H12"
                  stroke={power[3] ? "#8554ee" : "#798397"}
                  fill="none"
                  strokeWidth="3"
                />
              </>
            )}
          </g>
        );
      })}
      {[feed, main[0], main[1], main[2]].map(
        (q, i) =>
          q > 0 && (
            <Pipe
              key={i}
              d={`M${[149, 422, 700, 363][i]} ${ys[i] - 1}V${water(i)}`}
              q={q}
              color="#47a6d8"
            />
          ),
      )}
      {[0, 1].map(
        (i) =>
          extra[i] > 0 && (
            <Pipe
              key={i}
              d={`M${xs[i] + 329} ${ys[i + 1] - 1}V${water(i + 1)}`}
              q={extra[i]}
              color="#ce842c"
            />
          ),
      )}
    </svg>
  );
}

type Rig = ReturnType<typeof createRig>;
const homePose = { yaw: -0.21, pitch: 0.26, zoom: 1 };
function Perspective({
  plant,
  selected,
  select,
  fail,
}: Props & { fail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [model, setModel] = useState<Rig>();
  const [size, resize] = useState(0);
  const [pose, set] = useState(homePose);
  const tags = useRef<(HTMLButtonElement | null)[]>([]);
  const [labels, showLabels] = useState(true);
  const [reduced, reduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      reduce(
        query.matches || document.documentElement.dataset.motion === "Reduced",
      );
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    query.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      query.removeEventListener("change", update);
    };
  }, []);
  const drag = useRef<[number, number] | null>(null);
  useEffect(() => {
    let live = true,
      rig: Rig | undefined;
    const canvas = ref.current!;
    const observer = new ResizeObserver(() => resize((s) => s + 1));
    observer.observe(canvas);
    void import("./skid")
      .then(({ createRig }) => {
        if (live) {
          rig = createRig(canvas);
          setModel(rig);
        }
      })
      .catch(() => {
        if (live) fail();
      });
    return () => {
      live = false;
      observer.disconnect();
      rig?.dispose();
    };
  }, [fail]);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!model || !canvas) return;
    const projected = model.draw(
      plant,
      pose.yaw,
      pose.pitch,
      pose.zoom,
      reduced,
    );
    if (!labels) return;
    const placed: Array<{ x: number; y: number; half: number }> = [];
    // Give the selected vessel priority where sightlines cross during an orbit.
    projected
      .map(([x, y, z], i) => ({ x, y, z, i }))
      .sort(
        (a, b) =>
          Number(b.i === selected) - Number(a.i === selected) || a.z - b.z,
      )
      .forEach(({ x, y, i }) => {
        const el = tags.current[i];
        if (!el) return;
        const half = el.offsetWidth / 2;
        const left = Math.max(
          half + 4,
          Math.min(canvas.clientWidth - half - 4, x),
        );
        const top = [y, y - 26, y + 26, y - 52, y + 52].find(
          (t) =>
            t > 12 &&
            t < canvas.clientHeight - 12 &&
            !(
              t > canvas.clientHeight - 54 &&
              left + half > canvas.clientWidth - 138
            ) &&
            placed.every(
              (other) =>
                Math.abs(other.y - t) > 23 ||
                Math.abs(other.x - left) > other.half + half + 4,
            ),
        );
        const visible =
          top !== undefined &&
          x > 0 &&
          x < canvas.clientWidth &&
          y > 0 &&
          y < canvas.clientHeight;
        el.style.visibility = visible ? "visible" : "hidden";
        if (visible) {
          el.style.left = left + "px";
          el.style.top = top + "px";
          placed.push({ x: left, y: top, half });
        }
      });
  }, [
    model,
    plant,
    pose,
    size,
    selected,
    labels,
    reduced,
    plant.ticks,
    plant.history,
    plant.pump,
    plant.bypass.join(),
    plant.valve.join(),
    plant.heat.join(),
    plant.heatTarget,
    plant.chillerEnabled,
    plant.cool,
    plant.coolTarget,
  ]);
  return (
    <div className="rig-3d">
      <canvas
        ref={ref}
        tabIndex={0}
        aria-label="Drag or use arrow keys to rotate. Home resets the view."
        onDoubleClick={() => set(homePose)}
        onKeyDown={(e) => {
          if (e.key === "Home") {
            e.preventDefault();
            set(homePose);
            return;
          }
          if (!e.key.startsWith("Arrow")) return;
          e.preventDefault();
          const dx =
            e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0;
          const dy =
            e.key === "ArrowUp" ? 0.08 : e.key === "ArrowDown" ? -0.08 : 0;
          set((v) => ({
            ...v,
            yaw: v.yaw + dx,
            pitch: Math.max(0.02, Math.min(1.5, v.pitch + dy)),
          }));
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX, e.clientY];
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current[0],
            dy = e.clientY - drag.current[1];
          drag.current = [e.clientX, e.clientY];
          set((v) => ({
            ...v,
            yaw: v.yaw - dx * 0.008,
            pitch: Math.max(0.02, Math.min(1.5, v.pitch + dy * 0.008)),
          }));
        }}
      />
      {model &&
        labels &&
        names.map((name, i) => (
          <button
            className="vessel-tag"
            aria-pressed={selected === i}
            onClick={() => select(i)}
            key={i}
            ref={(el) => {
              tags.current[i] = el;
            }}
          >
            <strong>{name}</strong> {plant.levels[i].toFixed(0)} mm
          </button>
        ))}
      <div className="rig-camera">
        <button
          type="button"
          className="icon"
          aria-label="Vessel labels"
          title={labels ? "Hide vessel labels" : "Show vessel labels"}
          aria-pressed={labels}
          onClick={() => showLabels(!labels)}
        >
          <Tags />
        </button>
        <button
          className="icon"
          aria-label="Zoom out"
          onClick={() => set({ ...pose, zoom: Math.max(0.6, pose.zoom - 0.2) })}
        >
          <ZoomOut />
        </button>
        <button
          className="icon"
          aria-label="Zoom in"
          onClick={() => set({ ...pose, zoom: Math.min(3, pose.zoom + 0.2) })}
        >
          <ZoomIn />
        </button>
        <button
          className="icon"
          aria-label="Reset view"
          onClick={() => set(homePose)}
        >
          <RotateCcw />
        </button>
      </div>
    </div>
  );
}

export function RigView(props: Props) {
  const [view, setView] = useState("2D");
  const [broken, failed] = useState(false);
  const [fail] = useState(() => () => {
    failed(true);
    setView("2D");
  });
  return (
    <section className="card rig">
      <header className="cardhead">
        <h2>
          <Workflow />
          Three-tank test rig
        </h2>
        {broken ? (
          <small>3D unavailable · using 2D</small>
        ) : (
          <Options
            name="Rig view"
            options={["2D", "3D"]}
            value={view}
            choose={setView}
          />
        )}
      </header>
      <div className="schematic">
        {view === "2D" ? (
          <Diagram {...props} />
        ) : (
          <Perspective {...props} fail={fail} />
        )}
      </div>
      <div className="rig-key">
        {[
          ["#238dc8", "Pump feed"],
          [view === "3D" ? "#008d80" : "var(--teal)", "Gravity flow"],
          ["#ce842c", "Bypass"],
          ["#e65127", "Heater"],
          ["#8554ee", "Chiller"],
        ].map(([color, name]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name}
          </span>
        ))}
        <span>{view === "2D" ? "Dashed line · SP" : "Drag to rotate"}</span>
      </div>
    </section>
  );
}
