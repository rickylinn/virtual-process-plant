import { PID, pidDefaults, type PIDConfig } from "../controllers/pid";
import { Tank, tankDefaults, type TankConfig } from "../models/tank";
import { Loop, Clock } from "./loop";
export class Session {
  tank: TankConfig = { ...tankDefaults };
  pid = new PID({ ...pidDefaults });
  loop = new Loop(new Tank(this.tank), this.pid, 0.05, 65, 0);
  clock = new Clock();
  external = false;
  ready = false;
  running = false;
  speed = 1;
  constructor(demo = true) {
    if (demo) {
      this.clock.advance(this.loop, 38);
      this.running = true;
    }
  }
  reset(config = this.tank, dt = this.loop.dt, params = this.pid.config) {
    const manual = this.pid.manual;
    this.pid = new PID(params);
    this.pid.setManual(manual);
    this.tank = config;
    this.loop = new Loop(
      new Tank(config),
      this.pid,
      dt,
      this.loop.sp,
      this.loop.load,
    );
    this.clock = new Clock();
    this.running = false;
  }
  tune(values: Partial<PIDConfig>) {
    this.pid.config = { ...this.pid.config, ...values };
    this.loop.change();
  }
  mode(value?: number) {
    this.pid.setManual(value);
    this.loop.change();
  }
}
