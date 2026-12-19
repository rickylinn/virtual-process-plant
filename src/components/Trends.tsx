import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ChartSpline, Download, Clock3 } from "lucide-react";
import type { Loop } from "../simulation/loop";
import type { Point } from "../recording/history";
import { Options } from "./Inputs";

const lines = {
  sp: ["Setpoint (SP)", "orange"],
  pv: ["Process variable (PV)", "blue"],
  mv: ["Valve opening (MV)", "teal"],
  error: ["Control error", "purple"],
  p: ["Proportional", "blue"],
  i: ["Integral", "teal"],
  d: ["Derivative", "purple"],
} as const;
type Key = keyof typeof lines;
const groups: Record<string, Key[]> = {
  Process: ["sp", "pv", "mv"],
  Error: ["error"],
  "PID terms": ["p", "i", "d"],
};
function download(loop: Loop) {
  const url = URL.createObjectURL(
    new Blob([loop.history.csv()], { type: "text/csv" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "tank-" + loop.time.toFixed(2) + "s.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Keep local extrema, even when the time window contains 60,000 samples.
export function reduceTrend(data: Point[], keys: Key[]) {
  if (data.length <= 1500) return data;
  const size = Math.ceil(data.length / 300),
    result: Point[] = [data[0]];
  for (let i = 1; i < data.length - 1; i += size) {
    const indices = new Set<number>();
    for (const key of keys) {
      let low = i,
        high = i;
      for (let j = i + 1; j < Math.min(i + size, data.length - 1); j++) {
        if (data[j][key] < data[low][key]) low = j;
        if (data[j][key] > data[high][key]) high = j;
      }
      indices.add(low);
      indices.add(high);
    }
    for (const index of [...indices].sort((a, b) => a - b))
      result.push(data[index]);
  }
  result.push(data.at(-1)!);
  return result;
}

export function Trends({ loop }: { loop: Loop }) {
  const [group, setGroup] = useState("Process"),
    [duration, setDuration] = useState(60);
  const end = Math.max(duration, loop.time),
    start = end - duration;
  const groupsShown = group === "All" ? Object.keys(groups) : [group];
  const rows = loop.history.recent(Math.round(duration / loop.dt) + 1);

  const data = reduceTrend(
    rows,
    groupsShown.flatMap((g) => groups[g]),
  );
  return (
    <section className="card trends" id="trends">
      <header className="cardhead">
        <h2>
          <ChartSpline />
          Real-time trends
        </h2>
        <Options
          name="Displayed trends"
          value={group}
          choose={setGroup}
          options={[...Object.keys(groups), "All"]}
        />
        <div className="flex items-center gap-2">
          <label className="duration">
            <Clock3 />
            <select
              aria-label="Trend duration"
              value={duration}
              onChange={(e) => setDuration(+e.target.value)}
            >
              {[10, 30, 60, 120, 300, 600].map((n) => (
                <option value={n} key={n}>
                  {n} s
                </option>
              ))}
            </select>
          </label>
          <button
            className="outline"
            title="Download all retained samples"
            onClick={() => download(loop)}
          >
            <Download />
            Export CSV
          </button>
        </div>
      </header>
      {groupsShown.map((g) => {
        const unit = g === "Error" ? "pp" : "%";
        return (
          <div className="plot" key={g}>
            <div className="legend">
              {groups[g].map((k) => (
                <span key={k}>
                  <i
                    style={{
                      borderColor: "var(--" + lines[k][1] + ")",
                      borderTopStyle: k === "sp" ? "dashed" : "solid",
                    }}
                  />
                  {lines[k][0]}
                </span>
              ))}
            </div>
            <ResponsiveContainer
              width="100%"
              height={group === "All" ? 133 : 154}
              minWidth={0}
            >
              <LineChart
                data={data}
                syncId="tank"
                margin={{ top: 7, right: 21, left: 2, bottom: 1 }}
              >
                <CartesianGrid stroke="var(--grid)" strokeDasharray="4 4" />
                <XAxis
                  type="number"
                  dataKey="time"
                  domain={[start, end]}
                  allowDataOverflow
                  ticks={Array.from(
                    { length: 7 },
                    (_, i) => start + (duration * i) / 6,
                  )}
                  tickFormatter={(n) => +n.toFixed(1) + "s"}
                  tick={{ fill: "var(--muted)" }}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  height={23}
                  minTickGap={15}
                />
                <YAxis
                  domain={g === "Process" ? [0, 100] : ["auto", "auto"]}
                  ticks={g === "Process" ? [0, 25, 50, 75, 100] : undefined}
                  tickFormatter={(v) => +v.toFixed(2) + unit}
                  axisLine={false}
                  tick={{ fill: "var(--muted)" }}
                  tickLine={false}
                  width={58}
                  tickMargin={6}
                />
                <Tooltip
                  isAnimationActive={false}
                  contentStyle={{
                    background: "var(--panel)",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                  }}
                  labelFormatter={(v) => Number(v).toFixed(2) + " s"}
                  formatter={(v) => Number(v).toFixed(2) + " " + unit}
                />
                {groups[g].map((k) => (
                  <Line
                    key={k}
                    dataKey={k}
                    name={lines[k][0]}
                    isAnimationActive={false}
                    dot={false}
                    activeDot={{ r: 4 }}
                    type={k === "pv" || k === "error" ? "linear" : "stepAfter"}
                    stroke={"var(--" + lines[k][1] + ")"}
                    strokeWidth={2}
                    strokeDasharray={k === "sp" ? "7 5" : undefined}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        );
      })}
    </section>
  );
}
