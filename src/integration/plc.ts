import { Cascade, tanks } from "../cascade/plant";
import { cascadeWords } from "../cascade/registers";
import type { Session } from "../simulation/session";

// Match the local HTTP origins accepted by bridge/plugin.ts.
export function isLocalLab() {
  return (
    window.location.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
  );
}

type Config = { host: string; peer: string; port: number; unit: number };
export async function request<T>(
  action: string,
  body: object = {},
): Promise<T> {
  const res = await fetch("/__tank_modbus", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Tank-Bridge": "1" },
    body: JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout(1500),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Open the simulator through npm run dev or npm run preview.");
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}
export const registerMap = [
  ["PV · tank level", "% × 100"],
  ["SP · target", "% × 100"],
  ["MV · actual opening", "% × 100"],
  ["Error · signed", "pp × 100"],
  ["Inlet", "L/s × 100"],
  ["Outlet", "L/s × 100"],
  ["Disturbance · signed", "L/s × 100"],
  ["Status", "Bit flags"],
  ["Time · wraps", "0.1 s"],
  ["PLC control", "Bit flags"],
  ["Valve command · write", "% × 100"],
];
export function registers(s: Session) {
  const r = s.loop.point;
  const flags =
    Number(s.running) |
    (s.pid.manual === undefined ? 2 : 0) |
    (r.pv === 0 ? 4 : 0) |
    (r.pv === 100 ? 8 : 0) |
    (r.spill > 0 ? 16 : 0);
  return [
    ...[r.pv, r.sp, r.mv, r.error, r.inlet, r.outlet, r.load].map((n) =>
      Math.round(n * 100),
    ),
    flags,
    Math.floor(r.time * 10) & 65535,
  ];
}

export class PlcLink {
  config: Config = {
    host: "127.0.0.1",
    peer: "127.0.0.1",
    port: 1502,
    unit: 1,
  };
  id = "";
  busy = false;
  command: number | null = null;
  connected = false;
  error = "";
  private generation = 0;
  private syncedAt = 0;
  private syncing = false;
  private s: Session;
  readonly cascade: Cascade;
  valves: number[] | null = null;
  constructor(s: Session, cascade = new Cascade()) {
    this.cascade = cascade;
    this.s = s;
  }
  get status() {
    if (!this.id) return this.error ? "Link error" : "Modbus TCP";
    if (this.cascade.external)
      return this.cascade.ready ? "PLC · three tanks" : "Awaiting valves";
    if (this.s.external) return this.s.ready ? "PLC control" : "Awaiting MV";
    return this.connected ? "PLC online" : "Listening";
  }
  async start() {
    this.busy = true;
    this.error = "";
    try {
      const id = crypto.randomUUID();
      await request("start", { id, config: this.config });
      this.id = id;
    } catch (e) {
      this.error = String(e);
    } finally {
      this.busy = false;
    }
  }
  control(enabled: boolean) {
    if (enabled === this.s.external) return;
    this.generation++;
    this.s.running = false;
    this.s.speed = 1;
    this.command = null;
    this.s.external = enabled;
    this.s.ready = false;
    this.s.mode(this.s.loop.point.mv);
  }
  cascadeControl(enabled: boolean) {
    const p = this.cascade;
    if (p.external === enabled) return;
    this.generation++;
    this.valves = null;
    p.external = enabled;
    p.ready = false;
    p.speed = 1;
    p.running = false;
    for (const i of tanks) p.manual(i, p.valve[i]);
  }
  stop(reason = "") {
    this.cascadeControl(false);
    const id = this.id;
    this.control(false);
    this.id = "";
    this.connected = false;
    this.error = reason;
    if (id)
      void request("stop", { id }).catch(() => {
        /* Bridge lease expires independently. */
      });
  }
  async sync() {
    const id = this.id;
    if (!id || this.syncing) return;
    this.syncing = true;
    const generation = this.generation;
    try {
      const reply = await request<{
        connected: boolean;
        command: number | null;
        valves: number[] | null;
      }>("sync", {
        id,
        values: registers(this.s),
        enabled: this.s.external,
        cascade: cascadeWords(this.cascade),
        cascadeEnabled: this.cascade.external,
        generation,
      });
      if (id !== this.id || generation !== this.generation) return;
      this.connected = reply.connected;
      this.command = reply.command;
      this.valves = reply.valves;
      const p = this.cascade;
      if (p.external) {
        p.ready = !!reply.valves;
        if (!reply.valves) p.running = false;
        else {
          for (const i of tanks)
            if (reply.valves[i] / 100 !== p.valve[i])
              p.manual(i, reply.valves[i] / 100);
          p.history.replaceLatest(p.trace);
        }
      }
      this.syncedAt = performance.now();
      if (this.s.external) {
        this.s.ready = reply.command !== null;
        if (reply.command === null) this.s.running = false;
        else if (reply.command / 100 !== this.s.pid.manual)
          this.s.mode(reply.command / 100);
      }
    } catch (e) {
      if (id === this.id) this.stop(String(e));
    } finally {
      this.syncing = false;
    }
  }
  check() {
    if (
      this.cascade.external &&
      this.cascade.ready &&
      performance.now() - this.syncedAt > 1000
    ) {
      this.cascade.running = false;
      this.cascade.ready = false;
    }
    if (
      this.s.external &&
      this.s.ready &&
      performance.now() - this.syncedAt > 1000
    ) {
      this.s.running = false;
      this.s.ready = false;
    }
  }
}
