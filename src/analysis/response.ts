export class Response {
  readonly target: number;
  readonly start: number;
  readonly since: number;
  private low?: number;
  private high?: number;
  private entered?: number;
  private peak = 0;
  private window: { time: number; error: number }[] = [];
  iae = 0;
  ise = 0;
  constructor(time: number, sp: number, pv: number) {
    this.target = sp;
    this.start = pv;
    this.since = time;
    this.observe(time, pv, 0);
  }
  observe(time: number, pv: number, dt: number) {
    const error = this.target - pv,
      change = this.target - this.start;
    const age = time - this.since;
    this.iae += Math.abs(error) * dt;
    this.ise += error * error * dt;
    this.window.push({ time, error });
    while (this.window.length > 1 && this.window[1].time <= time - 10 + 1e-9)
      this.window.shift();
    if (Math.abs(change) < 0.1) return;
    const progress = (pv - this.start) / change;
    if (progress >= 0.1) this.low ??= age;
    if (progress >= 0.9) this.high ??= age;
    this.peak = Math.max(this.peak, progress - 1);
    if (Math.abs(error) <= 0.02 * Math.abs(change)) this.entered ??= age;
    else this.entered = undefined;
  }
  get values() {
    const errors = this.window.map((x) => x.error);
    const age = this.window.at(-1)!.time - this.since;
    const stable =
      age >= 10 && Math.max(...errors) - Math.min(...errors) <= 0.2;
    const settled = this.entered !== undefined && age - this.entered >= 10;
    return {
      rise: this.high === undefined ? null : this.high - this.low!,
      settling: settled ? this.entered! : null,
      overshoot: this.peak > 0 || settled ? this.peak * 100 : null,
      steady: stable ? errors.reduce((a, b) => a + b, 0) / errors.length : null,
      iae: age > 0 ? this.iae : null,
      ise: age > 0 ? this.ise : null,
    };
  }
}
