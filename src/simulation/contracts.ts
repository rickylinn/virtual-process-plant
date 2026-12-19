export type Flows = { inlet: number; outlet: number; spill: number };
export interface ProcessModel {
  readonly pv: number;
  flows(mv: number, load: number): Flows;
  advance(mv: number, load: number, seconds: number): void;
}
export type Command = {
  mv: number;
  p?: number;
  i?: number;
  d?: number;
  bias?: number;
};
export interface Controller {
  readonly interval: number;
  // Zero elapsed time requests a refresh without advancing dynamic states.
  sample(sp: number, pv: number, seconds: number): Command;
}
export const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
