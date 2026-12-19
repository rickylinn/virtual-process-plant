import { describe, expect, it } from "vitest";
import { Tank, tankDefaults } from "../src/models/tank";

describe("constant-area tank", () => {
  it("conserves volume and converts L/s and m³ into height", () => {
    const tank = new Tank({
      ...tankDefaults,
      area: 2,
      height: 2,
      initial: 50,
      coefficient: 10,
    });
    expect(tank.level).toBe(1);
    expect(tank.flows(50, 3)).toEqual({ inlet: 20, outlet: 13, spill: 0 });
    tank.advance(50, 3, 0.2);
    expect(tank.volume).toBeCloseTo(2.0014, 9);
    expect(tank.level).toBeCloseTo(1.0007, 9);
  });
  it("scales gravity drainage with the square root of head", () => {
    const tank = new Tank(tankDefaults);
    const full = new Tank({ ...tankDefaults, initial: 100 });
    expect(full.flows(0, 0).outlet).toBeCloseTo(2 * tank.flows(0, 0).outlet);
    expect(tank.flows(0, -100).outlet).toBe(0);
  });
  it("respects supply at empty and reports overflow at full", () => {
    const tank = new Tank(tankDefaults);
    tank.advance(0, 80, 10);
    expect(tank.pv).toBe(0);
    expect(tank.flows(50, 80).outlet).toBe(20);
    tank.advance(100, 0, 100);
    expect(tank.pv).toBe(100);
    expect(tank.flows(100, 0).spill).toBeCloseTo(40 - 14 * Math.sqrt(2));
  });
});
