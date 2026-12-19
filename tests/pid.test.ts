import { describe, it, expect } from "vitest";
import { PID, pidDefaults } from "../src/controllers/pid";

describe("independent PID", () => {
  it("applies action and mode independently", () => {
    const c = new PID({ ...pidDefaults, kp: 2, type: "P" });
    expect(c.sample(60, 50, 0.2)).toMatchObject({ mv: 20, i: 0, d: 0 });
    c.config.action = "Direct";
    expect(c.sample(60, 70, 0.2).mv).toBe(20);
    c.config.type = "PI";
    c.config.ki = 0.5;
    expect(c.sample(60, 70, 0.2)).toMatchObject({ mv: 21, i: 1, d: 0 });
  });
  it("filters the PV derivative without a setpoint kick", () => {
    const c = new PID({ ...pidDefaults, kd: 2, filter: 0.3 });
    c.sample(20, 20, 0);
    expect(c.sample(90, 20, 0.2).d).toBeCloseTo(0);
    expect(c.sample(90, 21, 0.2).d).toBeCloseTo(-4);
    expect(c.sample(90, 21, 0.2).d).toBeCloseTo(-2.4);
  });
  it("limits output and only integrates available headroom", () => {
    const c = new PID({
      ...pidDefaults,
      type: "PI",
      min: 5,
      max: 25,
      kp: 1,
      ki: 1,
    });
    for (let i = 0; i < 100; i++)
      expect(c.sample(60, 40, 1)).toMatchObject({ mv: 25, i: 5 });
    expect(c.sample(30, 60, 1)).toMatchObject({ mv: 5, i: 5 });
    expect(c.sample(40, 39, 1).mv).toBe(7);
  });
  it.each(["P", "PI", "PID"] as const)(
    "holds manual output on transfer in %s",
    (type) => {
      const c = new PID({ ...pidDefaults, type });
      c.setManual(42);
      c.sample(80, 32, 0);
      expect(c.sample(80, 34, 0.2).mv).toBe(42);
      c.setManual();
      expect(c.sample(80, 34, 0).mv).toBeCloseTo(42);
    },
  );
});
