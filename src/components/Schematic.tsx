import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Rotate3D, RotateCcw } from "lucide-react";
import { home, projection, rotate, type Projection } from "./orbit";
import type { createTankScene } from "./tankScene";
import type { Point } from "../recording/history";

import { TankDrawing } from "./TankDrawing";

function Instrument({
  y,
  tag,
  name,
}: {
  y: number;
  tag: string;
  name: string;
}) {
  return (
    <g className="device" transform={`translate(541 ${y})`}>
      <circle
        r="22"
        stroke="var(--soft)"
        strokeWidth="1.7"
        fill="var(--panel)"
      />
      <path d="M-22 0h44" stroke="var(--soft)" />
      <text y="-5" textAnchor="middle" fontWeight="700" fontSize="13">
        {tag}
      </text>
      <text y="15" textAnchor="middle" fontSize="12">
        101
      </text>
      <text x="34" y="5" fontWeight="550" fontSize="15">
        {name}
      </text>
    </g>
  );
}
// While orbiting, route callouts to the projected fittings. The full control
// diagram returns with the front view, where its signal paths are aligned.
function OrbitLabels({ r, view }: { r: Point; view: Projection }) {
  const inlet = view.project(314, 76);
  const outlet = view.project(506, 222);
  const valve = view.project(150, 76);
  const reverse = view.front < 0;
  const feed = reverse ? 708 : 32;
  const drain = 740 - feed;
  return (
    <g className="orbit-labels" fontSize="15" fontWeight="550">
      <g
        stroke="var(--muted)"
        strokeDasharray="4 4"
        strokeWidth="1.3"
        fill="none"
      >
        <path d={`M${feed} 66h${reverse ? -122 : 122}L${inlet.x} ${inlet.y}`} />
        <path
          d={`M${drain} 230h${reverse ? 122 : -122}L${outlet.x} ${outlet.y}`}
        />
      </g>
      <g textAnchor={reverse ? "end" : "start"}>
        <text x={feed} y="32">
          Inlet flow
        </text>
        <text x={feed} y="55" fontSize="19" fontWeight="650" fill="var(--ink)">
          {r.inlet.toFixed(2)} L/s
        </text>
        <text x={feed} y={Math.max(110, Math.min(216, valve.y + 42))}>
          Valve · {r.mv.toFixed(1)}%
        </text>
      </g>
      <g textAnchor={reverse ? "start" : "end"}>
        <text x={drain} y="198">
          Outlet flow
        </text>
        <text
          x={drain}
          y="220"
          fontSize="19"
          fontWeight="650"
          fill="var(--ink)"
        >
          {r.outlet.toFixed(2)} L/s
        </text>
      </g>
    </g>
  );
}

type TankScene = ReturnType<typeof createTankScene>;

export function Schematic({
  r,
  running,
  external,
}: {
  r: Point;
  running: boolean;
  external: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<TankScene>();
  const [use3D, setUse3D] = useState(false);
  const show3D = !!scene && use3D;
  const [angle, setAngle] = useState(home);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const view = projection(angle);
  const inspecting = show3D && angle !== home;
  function resetView() {
    drag.current = null;
    setAngle(home);
  }
  useEffect(() => {
    const element = canvas.current!;
    let active = true;
    let model: TankScene | undefined;
    function fallback() {
      if (active) setScene(undefined);
    }
    element.addEventListener("webglcontextlost", fallback);
    void import("./tankScene")
      .then(({ createTankScene }) => {
        if (!active) return;
        model = createTankScene(element);
        setScene(model);
      })
      .catch(fallback);
    return () => {
      active = false;
      element.removeEventListener("webglcontextlost", fallback);
      model?.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (!scene || !use3D) return;
    const motion =
      document.documentElement.dataset.motion !== "Reduced" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scene.draw(r, motion, view);
  }, [scene, use3D, r, view]);
  return (
    <div className={"schematic " + (!running ? "paused" : "")}>
      <div className="plant-view">
        <canvas
          ref={canvas}
          hidden={!show3D}
          tabIndex={show3D ? 0 : -1}
          aria-label="3D tank. Drag or use arrow keys to rotate. Press Home to reset the view."
          onPointerDown={(event) => {
            if (event.button !== 0 || !event.isPrimary) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
            };
          }}
          onPointerMove={(event) => {
            const prev = drag.current;
            if (!prev || prev.id !== event.pointerId) return;
            const dx =
              ((event.clientX - prev.x) * Math.PI * 2) /
              event.currentTarget.clientWidth;
            const dy =
              ((event.clientY - prev.y) * 1.6) /
              event.currentTarget.clientHeight;
            prev.x = event.clientX;
            prev.y = event.clientY;
            if (dx || dy) setAngle((old) => rotate(old, dx, dy));
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.id === event.pointerId) drag.current = null;
          }}
          onDoubleClick={resetView}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 0.45 : 0.15;
            switch (event.key) {
              case "Home":
                resetView();
                break;
              case "ArrowLeft":
                setAngle((old) => rotate(old, -step, 0));
                break;
              case "ArrowRight":
                setAngle((old) => rotate(old, step, 0));
                break;
              case "ArrowUp":
                setAngle((old) => rotate(old, 0, step));
                break;
              case "ArrowDown":
                setAngle((old) => rotate(old, 0, -step));
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
        />
        <svg
          viewBox="0 0 740 305"
          role="img"
          aria-label={`TK-101 at ${r.pv.toFixed(1)}%, valve ${r.mv.toFixed(1)}% open, inlet ${r.inlet.toFixed(2)}, outlet ${r.outlet.toFixed(2)} litres per second`}
        >
          <defs>
            <marker
              id="arrow"
              orient="auto"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3"
            >
              <path d="M0 0L6 3 0 6Z" fill="var(--teal)" />
            </marker>
          </defs>
          <TankDrawing
            point={r}
            view={view}
            threeD={show3D}
            inspecting={inspecting}
          />
          {inspecting ? (
            <OrbitLabels r={r} view={view} />
          ) : (
            <>
              <g
                stroke="var(--teal)"
                fill="none"
                strokeWidth="1.5"
                strokeDasharray="6 5"
                markerEnd="url(#arrow)"
              >
                <path d="M516 26H150V36" />
                <path d="M541 110V51" />
                <path d="M462 135H515" />
              </g>
              <Instrument
                y={26}
                tag="LIC"
                name={external ? "PLC controller" : "PID controller"}
              />
              <Instrument y={135} tag="LT" name="Level transmitter" />
              <g fontSize="15" fontWeight="500" fill="var(--soft)">
                <text x="23" y="29">
                  Inlet flow
                </text>
                <text
                  x="23"
                  y="53"
                  fontSize="19"
                  fontWeight="650"
                  fill="var(--ink)"
                >
                  {r.inlet.toFixed(2)} L/s
                </text>
                <text x="150" y="115" textAnchor="middle">
                  Inlet valve
                </text>
                <text
                  x="150"
                  y="137"
                  textAnchor="middle"
                  fill="var(--teal)"
                  fontWeight="700"
                  fontSize="18"
                >
                  {r.mv.toFixed(1)}%
                </text>
                <text x="580" y="178">
                  Outlet flow
                </text>
                <text
                  x="580"
                  y="201"
                  fontSize="19"
                  fontWeight="650"
                  fill="var(--ink)"
                >
                  {r.outlet.toFixed(2)} L/s
                </text>
              </g>
            </>
          )}
        </svg>
      </div>
      {show3D &&
        (inspecting ? (
          <button
            type="button"
            className="orbit-reset"
            title="Restore front view (Home)"
            onClick={resetView}
          >
            <RotateCcw />
            Reset view
          </button>
        ) : (
          <span className="orbit-hint">
            <Rotate3D />
            Drag to rotate
          </span>
        ))}
      {scene && (
        <button
          className="view-toggle"
          title={show3D ? "Show flat schematic" : "Show 3D vessel"}
          onClick={() => {
            resetView();
            setUse3D(!use3D);
          }}
          aria-label="3D vessel"
          aria-pressed={show3D}
        >
          <span>2D</span>
          <span>3D</span>
        </button>
      )}
      {(r.spill > 0 || r.pv === 0 || r.pv === 100) && (
        <strong role="status" className="alarm">
          {r.spill > 0
            ? "Overflow · " + r.spill.toFixed(2) + " L/s"
            : r.pv === 0
              ? "Tank empty"
              : "Tank full"}
        </strong>
      )}
    </div>
  );
}
