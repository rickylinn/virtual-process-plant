import { it, expect } from "vitest";
import { Session } from "../src/simulation/session";
import { Response } from "../src/analysis/response";
import { History } from "../src/recording/history";

it("runs the identical trajectory with different rendering schedules", () => {
  const a = new Session(false),
    b = new Session(false);
  for (let i = 0; i < 500; i++) a.clock.advance(a.loop, 0.017);
  b.clock.advance(b.loop, 8.5);
  expect(a.loop.time).toBe(8.5);
  expect(a.loop.history.recent()).toEqual(b.loop.history.recent());
});
it("holds MV between controller samples", () => {
  const { loop } = new Session(false);
  const start = loop.point;
  for (let i = 0; i < 3; i++) loop.step();
  expect(loop.point.pv).toBeGreaterThan(start.pv);
  expect(loop.point.mv).toBe(start.mv);
  loop.step();
  expect(loop.point.mv).not.toBe(start.mv);
});
it("changes level in response to valve and tuning", () => {
  const run = (gain: number, manual?: number) => {
    const s = new Session(false);
    s.tune({ kp: gain, type: "P" });
    if (manual !== undefined) s.mode(manual);
    s.clock.advance(s.loop, 5);
    return s.loop.point.pv;
  };
  expect(run(1, 0)).toBeLessThan(25);
  expect(run(1, 100)).toBeGreaterThan(35);
  expect(run(2)).toBeGreaterThan(run(0.5) + 5);
});
it("tracks targets and compensates for extra outlet demand", () => {
  const { loop, clock } = new Session(false);
  clock.advance(loop, 200);
  expect(loop.point.pv).toBeCloseTo(65, 1);
  expect(loop.response.values.rise).toBeCloseTo(12.7);
  expect(loop.response.values.overshoot).toBeCloseTo(19.24, 1);
  expect(loop.response.values.settling).toBeGreaterThan(20);
  loop.change(55);
  expect(loop.response.values.iae).toBeNull();
  clock.advance(loop, 200);
  expect(loop.point.pv).toBeCloseTo(55, 1);
  const before = loop.point.mv;
  loop.change(55, 5);
  clock.advance(loop, 5);
  expect(loop.point.pv).toBeLessThan(54);
  clock.advance(loop, 200);
  expect(loop.point.pv).toBeCloseTo(55, 1);
  expect(loop.point.mv - before).toBeCloseTo(12.5, 1);
  expect(loop.history.recent()).toHaveLength(12001);
});
it("measures downward crossings, confirms settling and invalidates it on departure", () => {
  const r = new Response(0, 10, 20);
  r.observe(1, 19, 1);
  r.observe(2, 11, 1);
  r.observe(3, 9, 1);
  expect(r.values.overshoot).toBeCloseTo(10, 9);
  expect(r.values).toMatchObject({
    rise: 1,
    settling: null,
    iae: 11,
    ise: 83,
    steady: null,
  });
  for (let t = 4; t <= 14; t++) r.observe(t, 10, 1);
  expect(r.values).toMatchObject({ settling: 4, steady: 0 });
  r.observe(15, 12, 1);
  expect(r.values.settling).toBeNull();
});
it("wraps in chronological order and exports paused changes", () => {
  const { loop } = new Session(false),
    h = new History(3);
  for (let i = 0; i < 5; i++) {
    loop.step();
    h.push(loop.point);
  }
  expect(h.recent().map((r) => r.time)).toEqual([3 * 0.05, 0.2, 0.25]);
  expect(h.csv().split("\n")).toHaveLength(4);
  loop.change(45, 5);
  expect(loop.history.csv().split("\n").at(-1)).toMatch(/^0.25,45,/);
});

it("accepts a controller with no PID diagnostics", async () => {
  const { Loop } = await import("../src/simulation/loop");
  const { Tank, tankDefaults } = await import("../src/models/tank");
  const controller = { interval: 0.2, sample: () => ({ mv: 90 }) };
  const loop = new Loop(new Tank(tankDefaults), controller, 0.05, 50, 0);
  for (let i = 0; i < 100; i++) loop.step();
  expect(loop.point.mv).toBe(90);
  expect(loop.point.pv).toBeGreaterThan(25);
});
