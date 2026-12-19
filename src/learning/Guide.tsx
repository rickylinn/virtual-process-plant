import { Gauge, Info } from "lucide-react";
import type { Props } from "../components/Controls";
import type { Session } from "../simulation/session";
const metrics = [
  [
    "rise",
    "Rise time",
    "s",
    "Elapsed time from first crossing 10% to first crossing 90% of the signed distance from starting PV to target.",
  ],
  [
    "settling",
    "Settling time",
    "s",
    "Time to enter ±2% of that distance around SP and remain there for at least 10 s. Leaving the band invalidates the result.",
  ],
  [
    "overshoot",
    "Overshoot",
    "%",
    "Largest excursion beyond target in the direction of travel, divided by the initial distance. Zero appears only after settling.",
  ],
  [
    "steady",
    "Steady-state error",
    "pp",
    "Mean signed error over the last 10 s, only when the range of PV is at most 0.2 percentage points. A slow drift can qualify.",
  ],
  [
    "iae",
    "IAE",
    "pp·s",
    "Integral absolute error. Sum of |SP − PV| × Δt at every completed step.",
  ],
  [
    "ise",
    "ISE",
    "pp²·s",
    "Integral squared error. Sum of (SP − PV)² × Δt. Larger deviations count more heavily.",
  ],
] as const;
export function Performance({ s, open }: Omit<Props, "refresh">) {
  const { values, since } = s.loop.response;
  return (
    <section className="card" id="performance">
      <header className="cardhead">
        <h2>
          <Gauge />
          Performance
        </h2>
        <button className="textbtn" onClick={() => open("Performance metrics")}>
          Since {since.toFixed(2)} s <Info />
        </button>
      </header>
      <div className="metrics">
        {metrics.map(([k, name, unit, desc]) => (
          <div key={k} title={desc}>
            {name}
            <strong>
              {values[k] === null ? (
                "N/A"
              ) : (
                <>
                  {values[k].toFixed(2)} <small>{unit}</small>
                </>
              )}
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}
export function Definitions() {
  return (
    <>
      <p>
        Metrics restart on reset and each change to SP or outlet demand. The
        first three require at least 0.1 percentage points (pp) between starting
        PV and SP. N/A means insufficient evidence.
      </p>
      {metrics.map(([k, name, , desc]) => (
        <div key={k}>
          <h3>{name}</h3>
          <p>{desc}</p>
        </div>
      ))}
    </>
  );
}
const topics = [
  [
    "Reading the loop",
    "Setpoint (SP) is the target level. The transmitter measures process variable (PV) as percent of tank height. The manipulated variable (MV) is inlet valve opening. Error = SP − PV in percentage points (pp). Positive error means the level is too low.",
  ],
  [
    "Proportional · Kp",
    "P = Kp × signed error. Kp adds valve percentage points per point of error. Higher Kp gives a stronger immediate response. P alone can leave an offset because some inlet flow must balance drainage.",
  ],
  [
    "Integral · Ki",
    "I accumulates Ki × signed error × sample time. Ki sets output points per pp·s. Increase it to remove offset faster. Too much integral keeps filling after the level reaches its target. P mode or Ki = 0 clears this term.",
  ],
  [
    "Derivative · Kd",
    "D opposes measured motion in reverse action. Kd scales output points per pp/s. A larger value can damp overshoot, but can magnify noise. A low-pass filter smooths the measured slope. Using PV avoids derivative kick from a setpoint step.",
  ],
  [
    "Overshoot and oscillation",
    "Water keeps accumulating while inlet exceeds outlet. A large gain, stored integral or delayed correction can drive level past target. Repeated overcorrection causes oscillation. Try reducing Ki and repeating the same step after reset.",
  ],
  [
    "Saturation and windup",
    "The valve cannot move past its limits. Continued integration there would store excess demand and delay recovery. The controller stops integration in the saturated direction and allows it to unwind.",
  ],
  [
    "Sample time and transfer",
    "The controller holds its command between samples. A long interval can miss changes and increase overshoot. In Manual the bias tracks your valve command so returning to Auto starts at the same opening.",
  ],
  [
    "Control action",
    "Reverse uses SP − PV. A rising level reduces inlet demand, giving negative feedback. Direct uses PV − SP and is appropriate for an outlet actuator. On this inlet it can drive the tank to a limit.",
  ],
];
export function Guide({ s }: { s: Session }) {
  const r = s.loop.point,
    c = s.pid.config;
  const { error, slope, increment, elapsed } = s.pid.calculation;
  return (
    <>
      {s.external && (
        <p>
          The external PLC commands the valve. These terms show the local
          controller tracking that command. The PLC’s internal PID terms are
          unavailable.
        </p>
      )}
      <div className="formula">
        <h3>
          Live calculation ·{" "}
          {s.external
            ? "PLC tracking"
            : s.pid.manual === undefined
              ? c.type
              : "Manual"}
        </h3>
        <div>
          Error = {r.sp.toFixed(2)} − {r.pv.toFixed(2)} = {r.error.toFixed(2)}{" "}
          pp
        </div>
        <div className="mt-2">
          P = {c.kp} × ({error.toFixed(3)}) = {r.p.toFixed(2)}
        </div>
        {c.type !== "P" && s.pid.manual === undefined && (
          <div>
            ΔI = {c.ki} × ({error.toFixed(3)}) × {elapsed.toFixed(2)} →{" "}
            {increment.toFixed(3)} after limits
          </div>
        )}
        {c.type === "PID" && (
          <div>
            D = {c.kd} × ({slope.toFixed(3)}) = {r.d.toFixed(2)}
          </div>
        )}
        <div className="between">
          {(["p", "i", "d", "bias"] as const).map((k) => (
            <span key={k}>
              {k.toUpperCase()}
              <b>{r[k].toFixed(2)}</b>
            </span>
          ))}
        </div>
        <div>
          MV = clamp(P + I + D + bias, {c.min}, {c.max})
        </div>
        <strong>
          {(r.p + r.i + r.d + r.bias).toFixed(2)} → {r.mv.toFixed(2)}%
        </strong>
      </div>
      <p>
        Terms reflect the last sample, held for {c.sample} s in Auto. The
        measured error updates every {s.loop.dt} s.
      </p>
      {topics.map(([title, body]) => (
        <details key={title}>
          <summary>{title}</summary>
          <p>{body}</p>
        </details>
      ))}
    </>
  );
}
