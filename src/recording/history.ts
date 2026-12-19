import type { Command, Flows } from "../simulation/contracts";
export type Point = Required<Command> &
  Flows & { time: number; sp: number; pv: number; error: number; load: number };
export class History<T = Point> {
  private rows: T[] = [];
  private cursor = 0;
  readonly capacity: number;
  constructor(size: number) {
    this.capacity = size;
  }
  push(row: T) {
    this.rows[this.cursor] = row;
    this.cursor = (this.cursor + 1) % this.capacity;
  }
  replaceLatest(row: T) {
    this.rows[(this.cursor + this.capacity - 1) % this.capacity] = row;
  }
  recent(count = this.capacity) {
    const length = Math.min(count, this.rows.length);
    const start = this.cursor - length;
    return start >= 0
      ? this.rows.slice(start, this.cursor)
      : this.rows.slice(start).concat(this.rows.slice(0, this.cursor));
  }
  csv(this: History<Point>) {
    const header =
      "time_s,SP_pct,PV_pct,MV_pct,error_pp,P_pct,I_pct,D_pct,bias_pct,inlet_L_s,outlet_L_s,extra_demand_L_s,spill_L_s";
    return [
      header,
      ...this.recent().map((r) =>
        [
          r.time,
          r.sp,
          r.pv,
          r.mv,
          r.error,
          r.p,
          r.i,
          r.d,
          r.bias,
          r.inlet,
          r.outlet,
          r.load,
          r.spill,
        ]
          .map((n) => +n.toFixed(7))
          .join(","),
      ),
    ].join("\r\n");
  }
}
