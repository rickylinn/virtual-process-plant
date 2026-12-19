import type { Point } from "../recording/history";
import { pivot, tankLevel, type Projection } from "./orbit";

const feed =
  "M36 76 H215 Q226 76 226 65 Q226 52 239 52 H302 Q314 52 314 64 V80";
const drain = "M458 222 H691";

function Flow({ path, rate }: { path: string; rate: number }) {
  if (rate <= 0) return null;
  return (
    <path
      d={path}
      className="stream"
      stroke="#1376b9"
      strokeWidth="3"
      strokeDasharray="9 20"
      strokeLinecap="round"
      fill="none"
      style={{ animationDuration: Math.max(0.15, 12 / rate) + "s" }}
    />
  );
}

// The front elevation uses the same pipe routing and operating range as the 3D view.
function Elevation({ point }: { point: Point }) {
  const surface = tankLevel(point.pv);
  return (
    <>
      <defs>
        <linearGradient id="level-fill" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#69c2ee" />
          <stop offset="1" stopColor="#378ccc" />
        </linearGradient>
        <linearGradient id="tank-frame">
          <stop stopColor="#a7b8c7" />
          <stop offset=".28" stopColor="#dbe5ed" />
          <stop offset=".82" stopColor="#c3d1dd" />
          <stop offset="1" stopColor="#97aaba" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinejoin="round">
        <path d={feed + " " + drain} stroke="#73869a" strokeWidth="12" />
        <path d={feed + " " + drain} stroke="#d2dee7" strokeWidth="9" />
      </g>
      <g stroke="#63788a" strokeWidth="1.5">
        {[120, 180, 506, 663].map((x) => (
          <rect
            key={x}
            x={x - 3}
            y={x < 200 ? 66 : 212}
            width="6"
            height="20"
            rx="1"
            fill="#aabccc"
          />
        ))}
        {[298, 438].map((x) => (
          <g key={x}>
            <rect x={x - 8} y="238" width="16" height="36" fill="#b2c3d1" />
            <rect
              x={x - 14}
              y="273"
              width="28"
              height="5"
              rx="1"
              fill="#768da1"
            />
          </g>
        ))}
        <rect
          x="274"
          y="71"
          width="188"
          height="172"
          rx="8"
          fill="url(#tank-frame)"
        />
        <rect
          x="282"
          y="77"
          width="172"
          height="155"
          fill="var(--tank-liner)"
        />
      </g>
      {point.pv > 0 && (
        <>
          <rect
            x="283"
            y={surface}
            width="170"
            height={232 - surface}
            fill="url(#level-fill)"
          />
          <path d={`M283 ${surface}H453`} stroke="#187cb9" strokeWidth="2" />
        </>
      )}
      {[71, 237].map((y) => (
        <rect
          key={y}
          x="270"
          y={y - 4}
          width="196"
          height="9"
          rx="2"
          fill="url(#tank-frame)"
          stroke="#62788d"
          strokeWidth="1.5"
        />
      ))}
      <rect x="305" y="70" width="18" height="12" rx="1" fill="#75899b" />
      {point.inlet > 0 && surface > 82 && (
        <>
          <path
            d={`M314 82V${surface}`}
            stroke="#75c6eb"
            strokeWidth={Math.min(10, Math.sqrt(point.inlet) * 1.5)}
          />
          <Flow path={`M314 82V${surface}`} rate={point.inlet} />
        </>
      )}
    </>
  );
}

function ValveSymbol({ value }: { value: number }) {
  return (
    <g transform="translate(150 76)" strokeLinejoin="round">
      <path d="M0 -25V0" stroke="var(--soft)" strokeWidth="3" />
      <path
        d="M-17 -22a17 11 0 0 1 34 0Z"
        fill="var(--tint)"
        stroke="var(--teal)"
        strokeWidth="2.5"
      />
      <path
        d={`M-6 ${-6 - value * 0.12}h12`}
        stroke="var(--teal)"
        strokeWidth="3"
      />
      <path
        d="M-18 -12L18 12V-12L-18 12Z"
        fill="var(--teal)"
        stroke="var(--teal)"
        strokeWidth="2"
      />
      <circle r="3.5" fill="var(--panel)" />
    </g>
  );
}

export function TankDrawing({
  point,
  view,
  threeD,
  inspecting,
}: {
  point: Point;
  view: Projection;
  threeD: boolean;
  inspecting: boolean;
}) {
  const y = (percent: number) =>
    threeD ? view.project(pivot.x, tankLevel(percent)).y : tankLevel(percent);
  const radius = threeD ? 90 * view.zoom : 86;
  const left = pivot.x - radius;
  const right = pivot.x + radius;
  const scaleSteps = y(0) - y(100) < 100 ? 2 : 4;
  const arc = threeD
    ? `A${radius} ${radius * view.sin} 0 0 0 ${2 * radius} 0`
    : `H${2 * radius}`;
  return (
    <>
      {!threeD && <Elevation point={point} />}
      {!inspecting && (
        <>
          <Flow
            path="M36 76H113M187 76H215Q226 76 226 65Q226 52 239 52H302Q314 52 314 64V75"
            rate={point.inlet}
          />
          <Flow path="M517 222H654" rate={point.outlet} />
          <path
            d="M21 67L37 76 21 85Z"
            fill={point.inlet ? "#238dc8" : "var(--muted)"}
          />
          <path
            d="M690 213L706 222 690 231Z"
            fill={point.outlet ? "#238dc8" : "var(--muted)"}
          />
          {!threeD && <ValveSymbol value={point.mv} />}
        </>
      )}
      <g className="scale" fontSize="13" fontWeight="500" fill="var(--soft)">
        {Array.from({ length: scaleSteps + 1 }, (_, i) => {
          const n = (i * 100) / scaleSteps;
          return (
            <g key={n} transform={`translate(${right + 12} ${y(n)})`}>
              <path d="M-6 0H1" stroke="var(--muted)" strokeWidth="1.5" />
              <text x="6" y="4">
                {n}%
              </text>
            </g>
          );
        })}
      </g>
      <g transform={`translate(${left} ${y(point.sp)})`}>
        <path
          d={`M-16 0H0${arc}`}
          fill="none"
          stroke="#fff"
          strokeOpacity=".6"
          strokeWidth="3.5"
          strokeDasharray="7 5"
        />
        <path
          d={`M-16 0H0${arc}`}
          fill="none"
          stroke="#e48114"
          strokeWidth="2"
          strokeDasharray="7 5"
        />
        <path d="M-25 -6L-14 0L-25 6Z" fill="var(--orange)" />
        <text
          x="-32"
          y="5"
          textAnchor="end"
          fontWeight="700"
          fontSize="14"
          fill="var(--orange)"
        >
          SP
        </text>
      </g>
      <g textAnchor="middle" className="tank-caption">
        <text
          className="tag"
          x="368"
          y="273"
          fontWeight="650"
          fill="var(--soft)"
        >
          TK-101
        </text>
        <text x="368" y="295" fontSize="21" fontWeight="680">
          {point.pv.toFixed(1)}%
        </text>
      </g>
    </>
  );
}
