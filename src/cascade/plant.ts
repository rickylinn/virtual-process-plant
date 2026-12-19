import { PID, pidDefaults } from "../controllers/pid";
import { Clock } from "../simulation/loop";
import { clamp } from "../simulation/contracts";
import { History } from "../recording/history";

export const tanks = [0, 1, 2];
export const ids = ["12", "23", "33"];
export const names = ["T1", "T2", "T3", "Reservoir"];
export const trials = [
  "Circulation",
  "Bypass",
  "Heating",
  "Cooling",
  "Drainage",
] as const;
export type Trial = (typeof trials)[number];

// Litres per mm, using the rectangular footprints from WT-C / 02.
const area = 0.4 * 0.33,
  poolArea = 1.2 * 0.65;
const capacity = [465 * area, 465 * area, 465 * area, 400 * poolArea];
const pipe = [2.34, 2.39, 2.32];
const stock = 256;
const sample = 0.5;
const capacityRows = 36001; // One hour at 10 Hz
const resistance = pipe.map(
  (length) =>
    ((0.025 * length) / 0.05 + 3.9) / (2 * (3600 * Math.PI * 0.025 ** 2) ** 2),
);
const cp = 4.186;
export const defaults = {
  levels: [310, 310, 310],
  initialTemp: 15,
  kvs: 20,
  bypassFlow: 0.4,
};

// Head from the source surface to the free jet. Pipe and valve losses
// both scale with Q². Solve the design review's pressure budget for Q.
function gravity(i: number, depth: number, kv: number) {
  if (kv <= 0 || depth <= 0) return 0;
  return Math.sqrt(
    (9.81 * (depth + 190)) / 1000 / (resistance[i] + 100 / kv ** 2),
  );
}
function volumes(levels: number[]) {
  const v = levels.map((h) => area * h);
  return [...v, stock - v.reduce((a, b) => a + b, 0)];
}
export const series = {
  Levels: ["T1", "T2", "T3", "Reservoir", "SP1", "SP2", "SP3"],
  Flow: ["FT-IN", "FT-12", "FT-23", "FT-33", "BV-12", "BV-23"],
  Valves: ["V-12", "V-23", "V-33"],
  Temperature: ["T1 °C", "T2 °C", "T3 °C", "Pool °C"],
  Power: ["EH-1", "EH-2", "EH-3", "Chiller"],
};
export type Trace = Record<string, number>;
class HeatRecord {
  first?: number;
  held?: number;
  entered?: number;
  peak?: number;
  excursion?: number;
  longest = 0;
  observe(time: number, temp: number, wet: boolean) {
    if (wet) {
      this.peak = Math.max(this.peak ?? temp, temp);
      if (temp >= 49) this.first ??= time;
    }
    if (wet && temp >= 49 && temp <= 50 + 1e-8) {
      this.entered ??= time;
      if (time - this.entered >= 180 - 1e-8) this.held ??= time;
    } else this.entered = undefined;
    if (wet && temp > 50 + 1e-8) {
      this.excursion ??= time;
      this.longest = Math.max(this.longest, time - this.excursion);
    } else this.excursion = undefined;
  }
}
export class Cascade {
  records = [new HeatRecord(), new HeatRecord()];
  drainTank = 0;
  drainedAt?: number;
  private observe() {
    this.records.forEach((r, i) =>
      r.observe(this.time, this.temp[i], this.volume[i] > 164 * area),
    );
    if (this.trial === "Drainage" && this.volume[this.drainTank] < 1e-8)
      this.drainedAt ??= this.time;
  }
  config = { ...defaults, levels: [...defaults.levels] };
  dt = 0.1;
  clock = new Clock();
  ticks = 0;
  running = false;
  speed = 1;
  trial: Trial = "Circulation";
  volume = volumes(defaults.levels);
  temp = Array<number>(4).fill(15);
  target = [310, 310, 310];
  loops = tanks.map(
    () =>
      new PID({
        ...pidDefaults,
        action: "Direct",
        kp: 3,
        ki: 0.09,
        kd: 0.5,
        sample,
      }),
  );
  valve = [0, 0, 0];
  pump = 1.65;
  bypass = [false, false];
  pulseUntil = [0, 0];
  heat = [0, 0, 0];
  chillerEnabled = false;
  cool = 12;
  heatTarget = 50;
  coolTarget = 15;
  spilled = 0;
  external = false;
  ready = false;
  history = new History<Trace>(capacityRows);
  constructor() {
    this.reset();
  }
  get time() {
    return this.ticks / 10;
  }
  get levels() {
    return this.volume.map((v, i) => v / (i === 3 ? poolArea : area));
  }
  get poolLow() {
    return this.volume[3] <= 100 * poolArea + 1e-8;
  }
  get flow() {
    const levels = this.levels;
    const feed = Math.min(
      this.pump,
      (Math.max(0, this.volume[3] - 100 * poolArea) * 3.6) / this.dt,
    );
    const main: number[] = [],
      extra: number[] = [];
    for (const i of tanks) {
      const q = gravity(i, levels[i], (this.config.kvs * this.valve[i]) / 100);
      const b = this.bypass[i]
        ? this.config.bypassFlow * Math.sqrt((levels[i] + 155) / 465)
        : 0;
      const fraction =
        q + b > 0
          ? Math.min(1, (this.volume[i] * 3.6) / (this.dt * (q + b)))
          : 0;
      main.push(q * fraction);
      extra.push(b * fraction);
    }
    return { feed, main, extra };
  }
  // The same fluxes drive tank volumes, mixed temperatures and displayed duty.
  private transfers() {
    const { feed, main, extra } = this.flow;
    const out = [...main.map((q, i) => q + extra[i]), feed].map(
      (q) => (q * this.dt) / 3.6,
    );
    return this.volume.map((v, i) => {
      const upstream = (i + 3) % 4;
      const remaining = Math.max(0, v - out[i]);
      const total = remaining + out[upstream];
      const mixed =
        total > 1e-9
          ? (remaining * this.temp[i] + out[upstream] * this.temp[upstream]) /
            total
          : this.temp[i];
      const cooling = i === 3;
      const target = cooling ? this.coolTarget : this.heatTarget;
      const request = ((target - mixed) * total * cp) / this.dt;
      const power = cooling
        ? this.chillerEnabled && v >= 100 * poolArea
          ? clamp(request, -this.cool, 0)
          : 0
        : v > 164 * area
          ? clamp(request, 0, this.heat[i])
          : 0;
      return {
        total,
        power,
        temp: total > 1e-9 ? mixed + (power * this.dt) / (cp * total) : mixed,
      };
    });
  }
  get power() {
    return this.transfers().map((t) => t.power);
  }
  get chillerStatus() {
    if (!this.chillerEnabled) return "Off";
    if (this.volume[3] < 100 * poolArea) return "Low level";
    if (this.cool === 0) return "Zero capacity";
    if (this.power[3] === 0) return "Standby";
    return this.running ? "Cooling" : "Paused";
  }
  get warnings() {
    const messages: string[] = [];
    const h = this.levels;
    if (this.poolLow && this.pump > 0)
      messages.push("Pump limited · reservoir at 100 mm");
    if (this.chillerEnabled && this.volume[3] < 100 * poolArea)
      messages.push("Chiller inhibited · reservoir below 100 mm");
    if (h[3] > 330) messages.push("Reservoir above reference range");
    tanks.forEach((i) => {
      if (h[i] < 0.001) messages.push(names[i] + " empty");
      if (h[i] >= 464.999) messages.push(names[i] + " full");
      if (h[i] <= 164 && this.heat[i])
        messages.push(names[i] + " heater inhibited");
    });
    if (this.spilled > 0) messages.push(this.spilled.toFixed(2) + " L spilled");
    return messages;
  }
  get trace(): Trace {
    const { feed, main, extra } = this.flow;
    const data = [
      ...this.levels,
      ...this.target,
      feed,
      ...main,
      ...extra.slice(0, 2),
      ...this.valve,
      ...this.temp,
      ...this.power,
    ];
    const row: Trace = { time: this.time };
    Object.values(series)
      .flat()
      .forEach((k, i) => (row[k] = data[i]));
    return row;
  }
  sampleLoop(i: number, elapsed = 0) {
    this.valve[i] = this.loops[i].sample(
      (this.target[i] * 100) / 465,
      (this.levels[i] * 100) / 465,
      elapsed,
    ).mv;
  }
  manual(i: number, command?: number) {
    this.loops[i].setManual(command);
    this.sampleLoop(i);
  }
  setBypass(i: number, on: boolean, seconds = 0) {
    this.bypass[i] = on;
    this.pulseUntil[i] = seconds ? this.time + seconds : 0;
  }
  reset() {
    this.clock = new Clock();
    this.ticks = 0;
    this.running = false;
    this.volume = volumes(this.config.levels);
    this.temp = Array(4).fill(
      this.trial === "Cooling" ? 35 : this.config.initialTemp,
    );
    this.spilled = 0;
    this.records = [new HeatRecord(), new HeatRecord()];
    this.drainedAt = undefined;
    this.observe();
    this.history = new History<Trace>(capacityRows);
    this.loops = this.loops.map((loop, i) => {
      const pid = new PID(loop.config);
      const dp = 9.81 * 0.5 - resistance[i] * this.pump ** 2;
      const balance =
        dp > 0 ? (1000 * this.pump) / (this.config.kvs * Math.sqrt(dp)) : 100;
      pid.setManual(loop.manual ?? clamp(balance, 0, 100));
      pid.sample(310 / 4.65, 310 / 4.65, 0);
      if (loop.manual === undefined) pid.setManual();
      pid.sample(310 / 4.65, 310 / 4.65, 0);
      return pid;
    });
    for (const i of tanks) this.sampleLoop(i);
    for (const i of [0, 1]) if (this.pulseUntil[i]) this.setBypass(i, false);
    if (this.trial === "Bypass") this.setBypass(0, true, 15);
    this.history.push(this.trace);
  }
  loadTrial(trial: Trial, selected = 0) {
    this.heatTarget = 50;
    this.coolTarget = 15;
    this.drainTank = selected;
    this.trial = trial;
    this.pump = trial === "Drainage" ? 0 : 1.65;
    this.target = [310, 310, 310];
    this.heat = [trial === "Heating" ? 18.3 : 0, 0, 0];
    this.chillerEnabled = trial === "Cooling";
    this.cool = 12;
    this.bypass = [false, false];
    this.pulseUntil = [0, 0];
    this.loops.forEach((loop, i) =>
      loop.setManual(
        trial === "Drainage" ? (i >= selected ? 100 : 0) : undefined,
      ),
    );
    this.reset();
    this.running = true;
  }
  step() {
    // Take all four withdrawals from the same state before depositing upstream water.
    const next = this.transfers();
    this.volume = next.map(({ total }, i) => {
      this.spilled += Math.max(0, total - capacity[i]);
      return Math.min(total, capacity[i]);
    });
    this.temp = next.map((t) => t.temp);
    this.ticks++;
    this.observe();
    for (const i of [0, 1])
      if (this.pulseUntil[i] && this.time >= this.pulseUntil[i])
        this.setBypass(i, false);
    if (this.ticks % 5 === 0) for (const i of tanks) this.sampleLoop(i, sample);
    this.history.push(this.trace);
  }
}
