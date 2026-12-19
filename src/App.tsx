import { lazy, Suspense, useEffect, useReducer, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  Timer,
  Settings2,
  Workflow,
  Cable,
} from "lucide-react";
import { Cascade } from "./cascade/plant";
import { PlcLink } from "./integration/plc";
import { ModbusAddresses } from "./integration/ModbusAddresses";
import { ModbusServerSettings } from "./integration/ModbusServerSettings";
import { Layout } from "./app/Layout";
import { Session } from "./simulation/session";
import {
  Controls,
  Settings,
  type Panel,
  type Props,
} from "./components/Controls";
import { Modal, Options } from "./components/Inputs";
import { Schematic } from "./components/Schematic";
import { Definitions, Guide, Performance } from "./learning/Guide";

const CascadePage = lazy(() => import("./cascade/CascadePage"));
const Trends = lazy(() =>
  import("./components/Trends").then((m) => ({ default: m.Trends })),
);

function elapsed(t: number) {
  const part = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return [part(t / 3600), part((t / 60) % 60), part(t % 60)].join(":");
}
function Toolbar({
  s,
  refresh,
  open,
  link,
  cascade,
}: Props & { link: PlcLink; cascade: boolean }) {
  const plant = cascade ? link.cascade : s;
  const time = cascade ? link.cascade.time : s.loop.time;
  return (
    <div className="toolbar">
      <h1>{cascade ? "Three Cascade Tank" : "PID Control Simulator"}</h1>
      <span className={"status " + (plant.running ? "running" : "")}>
        {plant.running ? "Running" : time ? "Paused" : "Ready"}
      </span>
      <div className="actions">
        <button
          className={"outline plc " + (link.id ? "online" : "")}
          title={
            link.id || link.error
              ? link.status
              : "Plant holding register addresses"
          }
          onClick={() => open("Modbus addresses")}
        >
          <Cable />
          Modbus addresses
        </button>
        <span className="timer" title="Simulation time">
          <Timer />
          {elapsed(time)}
        </span>
        <button
          disabled={plant.external && !plant.ready}
          className="primary"
          onClick={() => {
            plant.running = !plant.running;
            refresh();
          }}
        >
          {plant.running ? (
            <>
              <Pause fill="currentColor" />
              Pause
            </>
          ) : (
            <>
              <Play fill="currentColor" />
              {time ? "Resume" : "Start"}
            </>
          )}
        </button>
        <button
          className="outline"
          onClick={() => {
            plant.reset();
            refresh();
          }}
        >
          <RotateCcw />
          Reset
        </button>
        <Options
          name="Simulation speed"
          options={plant.external ? [1] : [1, 2, 5, 10]}
          suffix="×"
          value={plant.speed}
          choose={(n) => {
            plant.speed = n;
            refresh();
          }}
        />
      </div>
    </div>
  );
}
function Process({ s, open }: Omit<Props, "refresh">) {
  const r = s.loop.point;
  return (
    <section className="card process">
      <header className="cardhead">
        <h2>
          <Workflow />
          Process schematic
        </h2>
        <button className="textbtn" onClick={() => open("Process settings")}>
          <Settings2 />
          Process settings
        </button>
      </header>
      <Schematic r={r} running={s.running} external={s.external} />
      <div className="readings">
        {(
          [
            ["sp", "Setpoint", "orange"],
            ["pv", "Process variable", "blue"],
            ["mv", "Valve opening", "teal"],
            ["error", "Error", "purple"],
          ] as const
        ).map(([k, name, color]) => (
          <div
            key={k}
            style={
              { "--signal": "var(--" + color + ")" } as React.CSSProperties
            }
          >
            <span>
              {k === "error" ? <b>e</b> : <b>{k.toUpperCase()}</b>}
              {name}
            </span>
            <strong>
              {r[k].toFixed(2)}
              <small>{k === "error" ? " pp" : "%"}</small>
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function App() {
  const [s] = useState(() => new Session(location.hash !== "#cascade"));
  const [rig] = useState(() => new Cascade());
  const [link] = useState(() => new PlcLink(s, rig));
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [panel, open] = useState<Panel>();
  const close = () => {
    open(undefined);
    refresh();
  };
  const [cascade, setCascade] = useState(() => location.hash === "#cascade");
  const active = cascade ? rig : s;
  const { running, speed } = active;
  useEffect(() => {
    const switchPlant = () => {
      const next = location.hash === "#cascade";
      if (next === cascade) return;
      active.running = false;
      link.control(false);
      link.cascadeControl(false);
      open(undefined);
      setCascade(next);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", switchPlant);
    return () => window.removeEventListener("hashchange", switchPlant);
  }, [cascade, link, active]);
  useEffect(() => {
    document.title =
      (cascade ? "Three Cascade Tank" : "PID Control Simulator") +
      " | Virtual Process Plant";
  }, [cascade]);
  const linkId = link.id;
  useEffect(() => {
    if (!linkId) return;
    const update = () => {
      link.check();
      void link.sync().then(refresh);
    };
    const hidden = () => {
      if (document.hidden) {
        link.stop("Server stopped while the tab was hidden.");
        refresh();
      }
    };
    update();
    const timer = setInterval(update, 100);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [link, linkId]);

  useEffect(() => {
    if (!running) return;
    let then = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      if (!document.hidden && active.running) {
        active.clock.advance(
          cascade ? rig : s.loop,
          Math.min((now - then) / 1000, 1) * speed,
        );
        refresh();
      }
      then = now;
    }, 100);
    return () => clearInterval(timer);
  }, [active, cascade, rig, s, running, speed]);
  return (
    <Layout
      cascade={cascade}
      open={open}
      serverSettings={<ModbusServerSettings link={link} refresh={refresh} />}
    >
      <Toolbar {...{ s, refresh, open, link, cascade }} />
      {cascade ? (
        <Suspense fallback={<p>Loading three-tank rig…</p>}>
          <CascadePage {...{ link, refresh, panel, close }} />
        </Suspense>
      ) : (
        <>
          <div className="workspace">
            <Process {...{ s, open }} />
            <Controls {...{ s, open, refresh, link }} />
          </div>
          <Suspense fallback={<p className="p-6">Loading trends…</p>}>
            <Trends loop={s.loop} />
          </Suspense>
          <Performance {...{ s, open }} />

          {panel && (
            <Modal
              title={panel}
              size={panel === "Modbus addresses" ? "wide" : "normal"}
              close={close}
            >
              {panel === "Modbus addresses" ? (
                <ModbusAddresses s={s} command={link.command} />
              ) : panel === "PID guide" ? (
                <Guide s={s} />
              ) : panel === "Performance metrics" ? (
                <Definitions />
              ) : (
                <Settings {...{ s, panel, close }} />
              )}
            </Modal>
          )}
        </>
      )}
      <div className="foot">Educational simulation only</div>
    </Layout>
  );
}
