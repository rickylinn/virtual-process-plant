import { useState } from "react";
import {
  SlidersHorizontal,
  Settings2,
  ChartNoAxesCombined,
  Waves,
} from "lucide-react";
import { Options, Range } from "./Inputs";
import type { PlcLink } from "../integration/plc";
import type { Session } from "../simulation/session";
import type { TankConfig } from "../models/tank";
import type { PIDConfig } from "../controllers/pid";
export type Panel =
  | "Modbus addresses"
  | "Step change"
  | "Disturbance"
  | "Process settings"
  | "Controller settings"
  | "PID guide"
  | "Performance metrics";
export type Props = {
  s: Session;
  refresh: () => void;
  open: (panel: Panel) => void;
};
const gains = [
  [
    "kp",
    "Kp",
    "Proportional",
    10,
    0.1,
    "Output per point of error. High gain can cause oscillation.",
  ],
  [
    "ki",
    "Ki",
    "Integral",
    2,
    0.01,
    "Output per point-second of error. Removes persistent offset.",
  ],
  [
    "kd",
    "Kd",
    "Derivative",
    10,
    0.1,
    "Brakes a fast change in level. High gain amplifies noise.",
  ],
] as const;
export function Controls({
  s,
  refresh,
  open,
  link,
}: Props & { link?: PlcLink }) {
  const { loop, pid } = s,
    c = pid.config,
    auto = pid.manual === undefined;
  return (
    <section className="card controls" id="control">
      <header className="cardhead">
        <h2>
          <SlidersHorizontal />
          Controller
        </h2>
        <button
          className="icon"
          title="Controller settings"
          aria-label="Controller settings"
          onClick={() => open("Controller settings")}
        >
          <Settings2 />
        </button>
      </header>
      <div className="controlbody">
        {link?.id && (
          <div className="between">
            <span>Valve source</span>
            <Options
              name="Valve source"
              options={["Local", "PLC"]}
              value={s.external ? "PLC" : "Local"}
              choose={(value) => {
                link.control(value === "PLC");
                refresh();
              }}
            />
          </div>
        )}
        <div className="between">
          <span>Control mode</span>
          {s.external ? (
            <span role="status" className="plc-state">
              {s.ready ? "PLC · active" : "Waiting for 40011"}
            </span>
          ) : (
            <Options
              name="Control mode"
              options={["Auto", "Manual"]}
              value={auto ? "Auto" : "Manual"}
              choose={(n) => {
                s.mode(n === "Auto" ? undefined : loop.point.mv);
                refresh();
              }}
            />
          )}
        </div>
        <div className="between">
          <span>Controller type</span>
          <Options<PIDConfig["type"]>
            name="Controller type"
            options={["P", "PI", "PID"]}
            value={c.type}
            choose={(type) => {
              s.tune({ type });
              refresh();
            }}
          />
        </div>
        <hr />
        <div className="setpoint">
          <Range
            label={
              <>
                Setpoint <b>SP</b>
              </>
            }
            name="Setpoint"
            unit="%"
            hint="Target water level as a percentage of tank height."
            value={loop.sp}
            change={(n) => {
              loop.change(n);
              refresh();
            }}
          />
        </div>
        {!auto && (
          <Range
            disabled={s.external}
            label={s.external ? "PLC valve" : "Valve MV"}
            name="Manual valve"
            unit="%"
            hint="Command the inlet valve directly."
            min={c.min}
            max={c.max}
            value={+pid.manual!.toFixed(2)}
            change={(v) => {
              s.mode(v);
              refresh();
            }}
          />
        )}
        {gains.map(([key, symbol, label, max, step, hint], i) => (
          <Range
            key={key}
            name={symbol}
            label={
              <>
                <strong>{symbol}</strong>
                <small>{label}</small>
              </>
            }
            hint={hint}
            step={step}
            max={max}
            disabled={!auto || i >= c.type.length}
            value={c[key]}
            change={(n) => {
              s.tune({ [key]: n });
              refresh();
            }}
          />
        ))}
        <hr />
        <div className="grid grid-cols-2 gap-2">
          <button className="outline" onClick={() => open("Step change")}>
            <ChartNoAxesCombined />
            Step change
          </button>
          <button className="outline" onClick={() => open("Disturbance")}>
            <Waves />
            {loop.load === 0
              ? "Disturbance"
              : (loop.load > 0 ? "+" : "") + loop.load + " L/s"}
          </button>
        </div>
      </div>
    </section>
  );
}

const fields: [keyof TankConfig, string, string, number, number][] = [
  ["height", "Tank height", "m", 0.5, 12],
  ["area", "Cross-sectional area", "m²", 0.1, 20],
  ["initial", "Initial level", "%", 0, 100],
  ["maxFlow", "Maximum inlet", "L/s", 1, 200],
  ["coefficient", "Outlet coefficient", "L/s/√m", 0, 100],
];
function Field({
  label,
  unit,
  value,
  change,
  min,
  max,
}: {
  label: string;
  unit: string;
  value: number;
  change: (n: number) => void;
  min: number;
  max: number;
}) {
  return (
    <label className="formrow">
      <span>
        {label} <small>({unit})</small>
      </span>
      <input
        type="number"
        required
        step="any"
        min={min}
        max={max}
        defaultValue={value}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
export function Settings({
  s,
  close,
  panel,
}: {
  s: Session;
  close: () => void;
  panel: Panel;
}) {
  const [tank, setTank] = useState(s.tank),
    [dt, setDt] = useState(s.loop.dt);
  const [pid, setPid] = useState(s.pid.config);
  const [value, setValue] = useState(
    panel === "Step change" ? (s.loop.sp > 90 ? -10 : 10) : s.loop.load || 5,
  );
  const [error, setError] = useState("");
  const process = panel === "Process settings",
    controller = panel === "Controller settings",
    step = panel === "Step change";
  const sp = +(s.loop.sp + value).toFixed(6);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (process || controller) {
          if (pid.min >= pid.max)
            return setError("Minimum output must be below maximum output.");
          if (
            Math.abs(pid.sample / dt - Math.round(pid.sample / dt)) > 1e-7 ||
            pid.sample < dt
          )
            return setError(
              "Sample time must be a positive multiple of the simulation step.",
            );
          if (process) s.reset(tank, dt, pid);
          else s.tune(pid);
        } else if (step) {
          if (sp < 0 || sp > 100 || value === 0)
            return setError(
              "Choose a nonzero change that leaves the setpoint between 0 and 100%.",
            );
          s.loop.change(sp);
        } else s.loop.change(s.loop.sp, value);
        close();
      }}
    >
      {process && (
        <>
          {fields.map(([key, label, unit, min, max]) => (
            <Field
              key={key}
              {...{ label, unit, min, max }}
              value={tank[key]}
              change={(n) => setTank({ ...tank, [key]: n })}
            />
          ))}
          <label className="formrow">
            Simulation step (s)
            <select value={dt} onChange={(e) => setDt(+e.target.value)}>
              {[0.01, 0.02, 0.05, 0.1, 0.2].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {(process || controller) && (
        <>
          <Field
            label="Controller sample time"
            unit="s"
            min={0.01}
            max={10}
            value={pid.sample}
            change={(sample) => setPid({ ...pid, sample })}
          />
          <p>
            Use a multiple of {dt} s. Longer intervals delay the valve response.
          </p>
        </>
      )}
      {controller && (
        <>
          <Field
            label="Output minimum"
            unit="%"
            min={0}
            max={100}
            value={pid.min}
            change={(min) => setPid({ ...pid, min })}
          />
          <Field
            label="Output maximum"
            unit="%"
            min={0}
            max={100}
            value={pid.max}
            change={(max) => setPid({ ...pid, max })}
          />
          <Field
            label="Derivative filter time"
            unit="s"
            min={0.01}
            max={20}
            value={pid.filter}
            change={(filter) => setPid({ ...pid, filter })}
          />
          <label className="formrow">
            Control action
            <select
              value={pid.action}
              onChange={(e) =>
                setPid({
                  ...pid,
                  action: e.target.value as PIDConfig["action"],
                })
              }
            >
              <option>Reverse</option>
              <option>Direct</option>
            </select>
          </label>
          <p>
            Reverse closes the inlet as level rises. Direct reinforces the rise
            and can cause overflow.
          </p>
        </>
      )}
      {step && (
        <>
          <Field
            label="Setpoint change"
            unit="percentage points"
            value={value}
            min={-100}
            max={100}
            change={setValue}
          />
          <p>
            SP will change from {s.loop.sp}% to {sp}% in one step.
          </p>
        </>
      )}
      {panel === "Disturbance" && (
        <>
          <Field
            label="Extra outlet demand"
            unit="L/s"
            value={value}
            min={-100}
            max={100}
            change={setValue}
          />
          <p>
            Positive values drain more water. Negative values restrict drainage.
            Enter 0 to clear the disturbance. Current demand adjustment is{" "}
            {s.loop.load} L/s.
          </p>
        </>
      )}
      {process && (
        <p>
          Applying restarts the experiment at time zero and clears the recorded
          history.
        </p>
      )}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
      <footer>
        <button type="button" className="outline" onClick={close}>
          Cancel
        </button>
        <button className="primary">
          {process ? "Apply & reset" : "Apply"}
        </button>
      </footer>
    </form>
  );
}
