import { type Cascade } from "./plant";
export const addressNames = [
  "T1 level",
  "T2 level",
  "T3 level",
  "Reservoir level",
  "T1 SP",
  "T2 SP",
  "T3 SP",
  "FT-IN",
  "FT-12",
  "FT-23",
  "FT-33",
  "BV-12 flow",
  "BV-23 flow",
  "V-12 actual",
  "V-23 actual",
  "V-33 actual",
  "T1 temperature",
  "T2 temperature",
  "T3 temperature",
  "Pool temperature",
  "Status",
  "PLC control",
  "V-12 command",
  "V-23 command",
  "V-33 command",
];
export function cascadeWords(p: Cascade) {
  const { feed, main, extra } = p.flow;
  const flags =
    Number(p.running) |
    (Number(p.poolLow) << 1) |
    (Number(p.spilled > 0) << 2) |
    (Number(p.bypass[0]) << 3) |
    (Number(p.bypass[1]) << 4);
  return [
    ...[...p.levels, ...p.target].map((h) => Math.round(h * 10)),
    ...[feed, ...main, ...extra.slice(0, 2)].map((q) => Math.round(q * 1000)),
    ...[...p.valve, ...p.temp].map((n) => Math.round(n * 100)),
    flags,
  ];
}
