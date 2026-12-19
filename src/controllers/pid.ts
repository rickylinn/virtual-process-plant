import { clamp, type Controller } from "../simulation/contracts";
export type PIDConfig = {
  kp: number;
  ki: number;
  kd: number;
  sample: number;
  filter: number;
  min: number;
  max: number;
  action: "Reverse" | "Direct";
  type: "P" | "PI" | "PID";
};
export const pidDefaults: PIDConfig = {
  kp: 2.4,
  ki: 0.28,
  kd: 1.2,
  sample: 0.2,
  filter: 0.3,
  min: 0,
  max: 100,
  action: "Reverse",
  type: "PID",
};
export class PID implements Controller {
  config: PIDConfig;
  private previous?: number;
  private rate = 0;
  calculation = { error: 0, slope: 0, increment: 0, elapsed: 0 };
  private integral = 0;
  private bias = 0;
  private track?: number;
  manual?: number;
  constructor(config: PIDConfig) {
    this.config = config;
  }
  get interval() {
    return this.config.sample;
  }
  setManual(value?: number) {
    if (value === undefined && this.manual !== undefined)
      this.track = this.manual;
    this.manual = value;
  }
  sample(sp: number, pv: number, seconds: number) {
    const { kp, ki, kd, filter, type, action, min, max } = this.config;
    const sign = action === "Reverse" ? 1 : -1;
    const error = sign * (sp - pv);
    if (seconds > 0) {
      const change = pv - (this.previous ?? pv);
      this.rate = (filter * this.rate + change) / (filter + seconds);
    }
    this.previous = pv;
    const p = kp * error;
    const d = type === "PID" ? -sign * kd * this.rate : 0;
    const prior = this.integral;
    const integrating = type !== "P" && ki > 0;
    if (!integrating) this.integral = 0;
    // Track the actual output with a constant trim, including in P-only mode.
    if (this.manual !== undefined || this.track !== undefined) {
      const target = clamp(this.manual ?? this.track!, min, max);
      this.integral = 0;
      this.bias = target - p - d;
      this.track = undefined;
      if (this.manual !== undefined) this.manual = target;
    } else if (integrating) {
      const raw = this.bias + p + this.integral + d;
      const delta = ki * error * seconds;
      // Allow unwinding; limit only the part driving deeper into saturation.
      this.integral +=
        delta > 0
          ? Math.min(delta, Math.max(0, max - raw))
          : Math.max(delta, Math.min(0, min - raw));
    }
    this.calculation = {
      error,
      slope: -sign * this.rate,
      increment: this.integral - prior,
      elapsed: seconds,
    };
    return {
      p,
      i: this.integral,
      d,
      bias: this.bias,
      mv: clamp(this.bias + p + this.integral + d, min, max),
    };
  }
}
