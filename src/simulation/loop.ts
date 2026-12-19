import type { Controller, ProcessModel, Command } from "./contracts";
import { History, type Point } from "../recording/history";
import { Response } from "../analysis/response";

export class Loop {
  readonly plant: ProcessModel;
  readonly controller: Controller;
  readonly dt: number;
  readonly history: History;
  response: Response;
  private ticks = 0;
  private lastSample = 0;
  private command: Command;
  sp: number;
  load: number;
  constructor(
    plant: ProcessModel,
    controller: Controller,
    dt: number,
    sp: number,
    load: number,
  ) {
    this.plant = plant;
    this.controller = controller;
    this.dt = dt;
    this.sp = sp;
    this.load = load;
    this.history = new History(Math.round(600 / dt) + 1);
    this.response = new Response(0, sp, plant.pv);
    this.command = controller.sample(sp, plant.pv, 0);
    this.history.push(this.point);
  }
  get time() {
    return this.ticks * this.dt;
  }
  get point(): Point {
    const pv = this.plant.pv;
    return {
      time: this.time,
      sp: this.sp,
      pv,
      error: this.sp - pv,
      load: this.load,
      p: 0,
      i: 0,
      d: 0,
      bias: 0,
      ...this.command,
      ...this.plant.flows(this.command.mv, this.load),
    };
  }
  change(sp = this.sp, load = this.load) {
    if (sp !== this.sp || load !== this.load)
      this.response = new Response(this.time, sp, this.plant.pv);
    this.sp = sp;
    this.load = load;
    this.command = this.controller.sample(sp, this.plant.pv, 0);
    this.lastSample = this.ticks;
    this.history.replaceLatest(this.point);
  }
  step() {
    this.plant.advance(this.command.mv, this.load, this.dt);
    this.ticks++;
    const elapsed = (this.ticks - this.lastSample) * this.dt;
    if (elapsed + 1e-9 >= this.controller.interval) {
      this.command = this.controller.sample(this.sp, this.plant.pv, elapsed);
      this.lastSample = this.ticks;
    }
    this.response.observe(this.time, this.plant.pv, this.dt);
    this.history.push(this.point);
  }
}

export class Clock {
  private remainder = 0;
  advance(loop: Pick<Loop, "step" | "dt">, seconds: number) {
    this.remainder += seconds;
    const steps = Math.floor((this.remainder + 1e-9) / loop.dt);
    this.remainder -= steps * loop.dt;
    for (let i = 0; i < steps; i++) loop.step();
  }
}
