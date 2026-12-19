import { useState } from "react";
import {
  SlidersHorizontal,
  Settings2,
  ChartSpline,
  Download,
  Timer,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Options, Range, Modal } from "../components/Inputs";
import type { Panel } from "../components/Controls";
import { isLocalLab, type PlcLink } from "../integration/plc";
import { RigView } from "./RigView";
import {
  tanks,
  ids,
  names,
  series,
  trials,
  type Cascade,
  type Trial,
} from "./plant";
import { addressNames, cascadeWords } from "./registers";
import "./cascade.css";

const instructions: Record<Trial, string> = {
  Circulation:
    "Adjust one level target and watch the two downstream loops compensate.",
  Bypass:
    "BV-12 opens for 15 s. Compare the unmetered flow with FT-12 and the level in T2.",
  Heating:
    "T1 heats toward 50 °C. Observe how long it takes T2 to warm without local heat.",
  Cooling:
    "The reservoir coil removes up to 12 kW from a 35 °C start. Compare all four temperatures.",
  Drainage:
    "Select a tank to drain. The pump, heat and upstream outlets stop. Downstream valves open.",
};
type Props = { link: PlcLink; refresh: () => void };
function Addresses({ link }: { link: PlcLink }) {
  const p = link.cascade;
  const data = [
    ...cascadeWords(p),
    Number(p.external) + 2 * Number(p.ready),
    ...(link.valves ?? ["—", "—", "—"]),
  ];
  return (
    <>
      <h3>Three Cascade Tank · holding registers</h3>
      {!isLocalLab() && (
        <p>
          Live simulation values only. PLC access requires the local simulator.
        </p>
      )}
      <p>
        Read FC03 at offset 100, quantity 25. Select PLC under Level → Valve
        source for all three outlets. In PLC mode, write all three valve
        commands together with FC16 at offset 122, quantity 3. Send 0–10000 per
        valve every 200–500 ms.
      </p>
      <div className="register-scroll">
        <table className="registers">
          <thead>
            <tr>
              <th>Address</th>
              <th>Offset</th>
              <th>Signal</th>
              <th>Scale</th>
              <th>Raw</th>
            </tr>
          </thead>
          <tbody>
            {addressNames.map((name, i) => (
              <tr key={name}>
                <td>{40101 + i}</td>
                <td>{100 + i}</td>
                <td>{name}</td>
                <td>
                  {i < 7
                    ? "mm × 10"
                    : i < 13
                      ? "m³/h × 1000"
                      : i >= 16 && i < 20
                        ? "°C × 100"
                        : i === 20 || i === 21
                          ? "Flags"
                          : "% × 100"}
                </td>
                <td>{data[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Status bits 0–4 indicate running, low reservoir, spill recorded, BV-12
        open and BV-23 open. Control bits 0–1 indicate PLC enabled and fresh
        commands.
      </p>
    </>
  );
}
function Guide() {
  return (
    <>
      <h3>WT-C / 02 · Recirculating test rig</h3>
      <p>
        P-101 lifts water from the reservoir to Tank 1. Three 400 × 330 × 465 mm
        tanks sit 700 mm apart vertically. Free jets separate their levels
        hydraulically. The return feeds a 1200 × 650 × 400 mm reservoir. The
        system starts with 256 L.
      </p>
      <h3>Level control</h3>
      <p>
        Each outlet has a direct-acting PID. When level rises above its target,
        the valve opens further. Increasing V-12 lowers T1 and raises inflow to
        T2. Select a tank to tune its loop or take over the valve manually.
        Gains use percent of 465 mm and seconds. Sample time is 0.5 s.
      </p>
      <h3>Bypass and drainage</h3>
      <p>
        BV-12 and BV-23 take water upstream of the main meters. Total outflow is
        the main flow plus the bypass. Pulse a branch for 15 simulated seconds
        or leave it open. Select the tank to test before running Drainage. The
        pump stops, upstream valves close, and the selected outlet and all
        downstream valves open.
      </p>
      <h3>Heat transfer</h3>
      <p>
        Each vessel is perfectly mixed. Temperatures represent bulk water. The
        heating trial tracks T1 and T2 while their depths exceed 164 mm. The
        review band is 49–50 °C for 180 continuous seconds. A peak above 52 °C
        or more than 60 s above 50 °C flags a review. These are experiment
        criteria only. Heaters require more than 164 mm depth. The coil removes
        heat from the reservoir through a separate coolant circuit. Delivery is
        capped at the chosen targets. No stratification, transport lag or
        ambient losses are modeled.
      </p>
      <h3>Reservoir chiller</h3>
      <p>
        Select Chiller or click the reservoir. Set the cooling capacity and
        temperature setpoint, then switch On. The coil draws up to the selected
        power to hold the target. Cooling stops below 100 mm depth. The Power
        trend shows heat removal as negative.
      </p>
      <h3>Model limits</h3>
      <p>
        The pump has an ideal flow command and is limited below 100 mm of
        reservoir depth. Gravity flow includes the 50 mm pipe losses and an
        assumed linear valve characteristic. Air entrainment and residual
        hold-up are omitted. Spilled water leaves the system. These estimates
        are for training only.
      </p>
    </>
  );
}
function Parameters({
  plant: p,
  close,
}: {
  plant: Cascade;
  close: () => void;
}) {
  const [draft, set] = useState({ ...p.config, levels: [...p.config.levels] });
  return (
    <>
      {tanks.map((i) => (
        <Range
          key={i}
          label={names[i] + " initial"}
          name={names[i] + " initial level"}
          hint="Starting water depth"
          unit="mm"
          max={465}
          step={1}
          value={draft.levels[i]}
          change={(n) =>
            set({
              ...draft,
              levels: draft.levels.map((v, j) => (i === j ? n : v)),
            })
          }
        />
      ))}
      <Range
        label="Initial temp."
        name="Initial temperature"
        hint="Cooling starts at 35 °C"
        unit="°C"
        min={5}
        max={50}
        value={draft.initialTemp}
        change={(initialTemp) => set({ ...draft, initialTemp })}
      />
      <Range
        label="Valve Kvs"
        name="Valve Kvs"
        hint="Fully open flow coefficient"
        min={5}
        max={30}
        value={draft.kvs}
        change={(kvs) => set({ ...draft, kvs })}
      />
      <Range
        label="Bypass flow"
        name="Bypass flow"
        hint="Flow at 310 mm"
        min={0.05}
        max={1.5}
        step={0.05}
        value={draft.bypassFlow}
        change={(bypassFlow) => set({ ...draft, bypassFlow })}
      />
      <p>
        Reservoir start volume is{" "}
        {(256 - draft.levels.reduce((a, b) => a + b, 0) * 0.132).toFixed(1)} L.
        The cooling trial starts at 35 °C. Kvs is in m³/h at 1 bar. Bypass flow
        is in m³/h at 310 mm depth.
      </p>
      <p>
        Applying clears the current history and pauses the experiment at zero.
      </p>
      <footer>
        <button className="outline" onClick={close}>
          Cancel
        </button>
        <button
          className="primary"
          onClick={() => {
            p.config = draft;
            p.reset();
            close();
          }}
        >
          Apply & reset
        </button>
      </footer>
    </>
  );
}
type ControlTab = "Level" | "Heaters" | "Chiller" | "Tuning";
function Chiller({ link, refresh }: Props) {
  const p = link.cascade;
  return (
    <div className="controlbody chiller-controls">
      <div className="between">
        Reservoir chiller
        <Options
          name="Chiller enable"
          options={["Off", "On"]}
          value={p.chillerEnabled ? "On" : "Off"}
          choose={(v) => {
            p.chillerEnabled = v === "On";
            refresh();
          }}
        />
      </div>
      <div className="between chiller-reading">
        <span>
          Reservoir <strong>{p.temp[3].toFixed(1)} °C</strong>
        </span>
        <span>
          {p.chillerStatus} · {Math.abs(p.power[3]).toFixed(1)} kW
        </span>
      </div>
      <Range
        label="Capacity"
        name="Chiller power"
        hint="Maximum heat removal rate when the chiller is on"
        unit="kW"
        max={30}
        value={p.cool}
        change={(v) => {
          p.cool = v;
          refresh();
        }}
      />
      <Range
        label="Setpoint"
        name="Cooling target"
        hint="Lower reservoir temperature target"
        unit="°C"
        min={5}
        max={35}
        value={p.coolTarget}
        change={(v) => {
          p.coolTarget = v;
          refresh();
        }}
      />
      <p>
        The coil cools the reservoir while water is above the setpoint. Cooling
        stops below 100 mm depth. Switching off keeps your settings.
      </p>
    </div>
  );
}
function Controls({
  link,
  refresh,
  i,
  select,
  tab,
  choose,
}: {
  i: number;
  select: (n: number) => void;
  tab: ControlTab;
  choose: (v: ControlTab) => void;
} & Props) {
  const p = link.cascade,
    c = p.loops[i],
    auto = c.manual === undefined;
  const update = () => {
    p.sampleLoop(i);
    refresh();
  };
  return (
    <section className="card controls rig-controls">
      <header className="cardhead">
        <h2>
          <SlidersHorizontal />
          Controls
        </h2>
        <Options<ControlTab>
          name="Control panel"
          options={["Level", "Heaters", "Chiller", "Tuning"]}
          value={tab}
          choose={choose}
        />
      </header>
      {tab === "Chiller" ? (
        <Chiller link={link} refresh={refresh} />
      ) : (
        <div className="controlbody" key={i}>
          <Options
            name="Selected tank"
            options={["Tank 1", "Tank 2", "Tank 3"]}
            value={"Tank " + (i + 1)}
            choose={(n) => select(Number(n.at(-1)) - 1)}
          />
          {tab === "Level" ? (
            <>
              {link.id && (
                <div className="between">
                  Valve source
                  <Options
                    name="Valve source"
                    options={["Local", "PLC"]}
                    value={p.external ? "PLC" : "Local"}
                    choose={(n) => {
                      link.cascadeControl(n === "PLC");
                      refresh();
                    }}
                  />
                </div>
              )}
              <div className="between">
                V-{ids[i]} control
                {p.external ? (
                  <span className="plc-state">
                    {p.ready ? "PLC · active" : "Waiting for 40123–40125"}
                  </span>
                ) : (
                  <Options
                    name="Control mode"
                    value={auto ? "Auto" : "Manual"}
                    options={["Auto", "Manual"]}
                    choose={(v) => {
                      p.manual(i, v === "Auto" ? undefined : p.valve[i]);
                      refresh();
                    }}
                  />
                )}
              </div>
              <div className="setpoint">
                <Range
                  name="Level target"
                  label="Setpoint"
                  unit="mm"
                  hint="Target depth in the selected tank"
                  value={p.target[i]}
                  change={(v) => {
                    p.target[i] = v;
                    update();
                  }}
                  max={465}
                  step={1}
                />
              </div>
              <Range
                name="Outlet valve"
                label="Valve"
                unit="%"
                hint="Switch to Manual for direct valve adjustment"
                disabled={auto || p.external}
                value={+p.valve[i].toFixed(1)}
                change={(v) => {
                  p.manual(i, v);
                  refresh();
                }}
              />
              <hr />
              <Range
                name="Pump flow"
                label="P-101 · m³/h"
                hint="Requested supply flow. Set to zero to stop."
                max={3}
                step={0.01}
                value={p.pump}
                change={(v) => {
                  p.pump = v;
                  refresh();
                }}
              />
              {[0, 1].map((j) => (
                <div className="between bypass" key={j}>
                  <span>
                    BV-{ids[j]} · {p.flow.extra[j].toFixed(2)} m³/h
                  </span>
                  <Options
                    name={"BV-" + ids[j]}
                    options={["Shut", "Open", "15 s"]}
                    value={
                      p.pulseUntil[j] ? "15 s" : p.bypass[j] ? "Open" : "Shut"
                    }
                    choose={(v) => {
                      p.setBypass(j, v !== "Shut", v === "15 s" ? 15 : 0);
                      refresh();
                    }}
                  />
                </div>
              ))}
            </>
          ) : tab === "Tuning" ? (
            <>
              <div className="between">
                Direct action
                <Options<typeof c.config.type>
                  name="Controller type"
                  options={["P", "PI", "PID"]}
                  value={c.config.type}
                  choose={(type) => {
                    c.config.type = type;
                    update();
                  }}
                />
              </div>
              {(["kp", "ki", "kd"] as const).map((k, j) => (
                <Range
                  key={k}
                  label={["Proportional", "Integral", "Derivative"][j]}
                  name={k}
                  hint="Gains use normalized level and time in seconds"
                  value={c.config[k]}
                  max={j === 1 ? 2 : 10}
                  step={j === 1 ? 0.01 : 0.1}
                  disabled={j >= c.config.type.length}
                  change={(v) => {
                    c.config[k] = v;
                    update();
                  }}
                />
              ))}
              <p>
                Higher level opens the outlet. The local loop samples every 0.5
                s and holds output within 0–100%. Manual and PLC modes track the
                applied command.
              </p>
            </>
          ) : (
            <>
              <Range
                label={names[i] + " heater"}
                name="Heater power"
                hint="Power available to this tank"
                unit="kW"
                value={p.heat[i]}
                max={30}
                change={(v) => {
                  p.heat[i] = v;
                  refresh();
                }}
              />
              <Range
                label="Heat limit"
                name="Heating target"
                hint="Upper temperature target for all heaters"
                unit="°C"
                min={15}
                max={55}
                value={p.heatTarget}
                change={(v) => {
                  p.heatTarget = v;
                  refresh();
                }}
              />
              <p>
                Heaters are inhibited at or below 164 mm. The heat limit applies
                to all three tanks.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

const colors = [
  "var(--blue)",
  "var(--teal)",
  "var(--purple)",
  "var(--muted)",
  "#d07614",
  "#b94674",
];
type Group = keyof typeof series;
function Trends({
  plant: p,
  group,
  set,
}: {
  plant: Cascade;
  group: Group;
  set: (g: Group) => void;
}) {
  const [duration, windowSize] = useState(
    p.trial === "Heating" || p.trial === "Cooling" ? 1800 : 120,
  );
  const rows = p.history.recent(duration * 10 + 1);
  rows[rows.length - 1] = p.trace;
  const end = Math.max(p.time, duration);
  const stride = Math.ceil(rows.length / 1200);
  const unit = {
    Levels: "mm",
    Flow: "m³/h",
    Valves: "%",
    Temperature: "°C",
    Power: "kW",
  }[group];
  const color = (j: number) => colors[group === "Levels" && j >= 4 ? j - 4 : j];
  function download() {
    const all = p.history.recent();
    all[all.length - 1] = p.trace;
    const keys = Object.keys(all[0]);
    const headers = [
      "time_s",
      ...Object.entries(series).flatMap(([k, fields]) =>
        fields.map(
          (n) =>
            n.replace(" °C", "") +
            "_" +
            {
              Levels: "mm",
              Flow: "m3_h",
              Valves: "pct",
              Temperature: "C",
              Power: "kW",
            }[k],
        ),
      ),
    ];
    const csv = [
      headers.join(","),
      ...all.map((row) => keys.map((k) => +row[k].toFixed(5)).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cascade-" + p.time.toFixed(1) + "s.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="card trends">
      <header className="cardhead">
        <h2>
          <ChartSpline />
          Real-time trends
        </h2>
        <Options<Group>
          name="Trend signals"
          options={["Levels", "Flow", "Valves", "Temperature", "Power"]}
          value={group}
          choose={set}
        />
        <div className="flex gap-2">
          <label className="duration">
            <Timer />
            <select
              aria-label="Trend window"
              value={duration}
              onChange={(e) => windowSize(+e.target.value)}
            >
              {[30, 60, 120, 300, 600, 1800, 3600].map((v) => (
                <option key={v} value={v}>
                  {v >= 600 ? v / 60 + " min" : v + " s"}
                </option>
              ))}
            </select>
          </label>
          <button className="outline" onClick={download}>
            <Download />
            Export CSV
          </button>
        </div>
      </header>
      <div className="plot">
        <div className="legend">
          {series[group].map((key, j) => (
            <span key={key}>
              <i
                style={{
                  borderColor: color(j),
                  borderTopStyle:
                    group === "Levels" && j >= 4 ? "dashed" : "solid",
                }}
              />
              {key}
            </span>
          ))}
          <span>{unit}</span>
        </div>
        <ResponsiveContainer width="100%" height={165} minWidth={0}>
          <LineChart
            data={rows.filter(
              (_, i) => i % stride === 0 || i === rows.length - 1,
            )}
            margin={{ top: 6, right: 22, bottom: 0, left: 0 }}
          >
            <CartesianGrid stroke="var(--grid)" strokeDasharray="4 4" />
            <XAxis
              dataKey="time"
              type="number"
              domain={[end - duration, end]}
              tickFormatter={(n) => Number(n).toFixed(0) + "s"}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              width={52}
              domain={
                group === "Levels"
                  ? [0, 465]
                  : group === "Valves"
                    ? [0, 100]
                    : ["auto", "auto"]
              }
              tickFormatter={(v) => String(+Number(v).toFixed(2))}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              isAnimationActive={false}
              labelFormatter={(n) => Number(n).toFixed(1) + " s"}
              formatter={(v) => Number(v).toFixed(2) + " " + unit}
              contentStyle={{
                background: "var(--panel)",
                borderColor: "var(--line)",
                borderRadius: 6,
              }}
            />
            {series[group].map((key, j) => (
              <Line
                key={key}
                dataKey={key}
                stroke={color(j)}
                strokeDasharray={
                  group === "Levels" && j >= 4 ? "6 4" : undefined
                }
                dot={false}
                strokeWidth={group === "Levels" && j >= 4 ? 1.4 : 2}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Results({ plant: p }: { plant: Cascade }) {
  if (p.trial === "Drainage") {
    const i = p.drainTank;
    return (
      <section className="card trial-results">
        <strong>{names[i]} drainage</strong>
        <span>Initial {p.config.levels[i]} mm</span>
        <span>Remaining {p.volume[i].toFixed(2)} L</span>
        <span>
          {p.drainedAt === undefined
            ? "Elapsed " + p.time.toFixed(1)
            : "Empty at " + p.drainedAt.toFixed(1)}{" "}
          s
        </span>
      </section>
    );
  }
  if (p.trial !== "Heating") return null;
  return (
    <section className="card trial-results">
      {p.records.map((r, i) => (
        <div key={i}>
          <strong>{names[i]} heating</strong>
          <span>
            49 °C at {r.first === undefined ? "—" : r.first.toFixed(1) + " s"}
          </span>
          <span>
            {r.held === undefined
              ? "In band " +
                Math.floor(p.time - (r.entered ?? p.time)) +
                " / 180 s"
              : "Hold met at " + r.held.toFixed(1) + " s"}
          </span>
          <span>Peak {r.peak?.toFixed(2) ?? "—"} °C</span>
          <span>Longest above 50 °C · {r.longest.toFixed(1)} s</span>
          {((r.peak ?? 0) > 52 || r.longest > 60) && (
            <strong className="review">Review</strong>
          )}
        </div>
      ))}
    </section>
  );
}
export default function CascadePage({
  link,
  refresh,
  panel,
  close,
}: Props & { panel?: Panel; close: () => void }) {
  const p = link.cascade;
  const [selected, select] = useState(p.trial === "Drainage" ? p.drainTank : 0);
  const [tab, setTab] = useState<ControlTab>(
    p.trial === "Cooling"
      ? "Chiller"
      : p.trial === "Heating"
        ? "Heaters"
        : "Level",
  );
  const activeVessel = tab === "Chiller" ? 3 : selected;
  const selectVessel = (i: number) => {
    if (i === 3) {
      setTab("Chiller");
      return;
    }
    if (tab === "Chiller") setTab("Level");
    select(i);
  };
  const [settings, showSettings] = useState(false);
  const [trial, choose] = useState<Trial>(p.trial);
  const [group, set] = useState<Group>(
    p.trial === "Heating" || p.trial === "Cooling" ? "Temperature" : "Levels",
  );
  const { main, feed } = p.flow;
  const alerts = p.warnings,
    power = p.power;
  return (
    <div className="cascade-page">
      <section className="card trial-bar">
        <label>
          Experiment
          <select
            value={trial}
            disabled={p.external}
            onChange={(e) => choose(e.target.value as Trial)}
          >
            {trials.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <button
          className="outline"
          disabled={p.external}
          onClick={() => {
            p.loadTrial(trial, selected);
            setTab(
              trial === "Cooling"
                ? "Chiller"
                : trial === "Heating"
                  ? "Heaters"
                  : "Level",
            );
            set(
              trial === "Heating" || trial === "Cooling"
                ? "Temperature"
                : "Levels",
            );
            if (trial !== "Drainage") select(0);
            refresh();
          }}
          title="Reset the rig and start a new experiment"
        >
          Run preset
        </button>
        <p>
          {p.external
            ? "PLC controls all three outlets. Select Local to use presets."
            : instructions[trial]}
        </p>
        <button className="textbtn" onClick={() => showSettings(true)}>
          <Settings2 />
          Process settings
        </button>
      </section>
      <div className="workspace">
        <RigView plant={p} selected={activeVessel} select={selectVessel} />
        <Controls
          link={link}
          i={selected}
          tab={tab}
          choose={setTab}
          select={select}
          refresh={() => {
            p.history.replaceLatest(p.trace);
            refresh();
          }}
        />
      </div>
      {alerts.length > 0 && (
        <div role="status" className="rig-warning">
          {alerts.join(" · ")}
        </div>
      )}
      <div className="card rig-readouts">
        {names.map((n, i) => (
          <button
            key={n}
            title={i === 3 ? "Open chiller controls" : undefined}
            className={i === activeVessel ? "selected" : ""}
            onClick={() => selectVessel(i)}
          >
            <div>
              <strong>{n}</strong>
              <b>{p.levels[i].toFixed(1)} mm</b>
              <span>
                {p.volume[i] > 1e-8 ? p.temp[i].toFixed(1) + " °C" : "Dry"}
              </span>
            </div>
            <div>
              <span>{p.volume[i].toFixed(1)} L</span>
              <span>
                {i === 3 ? "FT-IN" : "FT-" + ids[i]}{" "}
                {(i === 3 ? feed : main[i]).toFixed(2)} m³/h
              </span>
              <span>{power[i].toFixed(1)} kW</span>
            </div>
            {i < 3 && (
              <div>
                <span>SP {p.target[i]} mm</span>
                <span>
                  V-{ids[i]} {p.valve[i].toFixed(1)}%
                </span>
                <span>
                  {p.external
                    ? "PLC"
                    : p.loops[i].manual === undefined
                      ? "Auto"
                      : "Manual"}
                </span>
              </div>
            )}
            {i === 3 && (
              <div>
                <span>Chiller · {p.chillerStatus}</span>
                <span>
                  Total {p.volume.reduce((a, b) => a + b, 0).toFixed(1)} L
                </span>
              </div>
            )}
          </button>
        ))}
      </div>
      <Results plant={p} />
      <Trends key={p.trial} plant={p} group={group} set={set} />
      {settings && (
        <Modal title="Process settings" close={() => showSettings(false)}>
          <div className="rig-settings">
            <Parameters
              plant={p}
              close={() => {
                showSettings(false);
                refresh();
              }}
            />
          </div>
        </Modal>
      )}
      {panel && (
        <Modal
          title={
            panel === "Modbus addresses" ? "Modbus addresses" : "Rig guide"
          }
          size="wide"
          close={close}
        >
          {panel === "Modbus addresses" ? <Addresses link={link} /> : <Guide />}
        </Modal>
      )}
    </div>
  );
}
