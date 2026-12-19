import { clamp, type ProcessModel } from "../simulation/contracts";
export const tankDefaults = {
  height: 2,
  area: 0.5,
  maxFlow: 40,
  coefficient: 14,
  initial: 25,
};
export type TankConfig = typeof tankDefaults;
export class Tank implements ProcessModel {
  readonly config: TankConfig;
  volume: number;
  constructor(config: TankConfig) {
    this.config = config;
    this.volume = (this.capacity * config.initial) / 100;
  }
  get capacity() {
    return this.config.height * this.config.area;
  }
  get level() {
    return this.volume / this.config.area;
  }
  get pv() {
    return clamp((this.level / this.config.height) * 100, 0, 100);
  }
  flows(mv: number, load: number) {
    const inlet = (this.config.maxFlow * clamp(mv, 0, 100)) / 100;
    const demand = Math.max(
      0,
      this.config.coefficient * Math.sqrt(this.level) + load,
    );
    const outlet = this.volume === 0 ? Math.min(inlet, demand) : demand;
    const spill =
      this.volume === this.capacity ? Math.max(0, inlet - outlet) : 0;
    return { inlet, outlet, spill };
  }
  advance(mv: number, load: number, seconds: number) {
    const { inlet, outlet } = this.flows(mv, load);
    this.volume = clamp(
      this.volume + ((inlet - outlet) * seconds) / 1000,
      0,
      this.capacity,
    );
  }
}
