# Virtual Process Plant

A browser-based control lab with a single-tank PID simulator and a three-tank cascade. The models and controllers run locally. An optional Node bridge lets a lab PLC control simulated valves over Modbus TCP. No user account or database is needed. Keep this training project separate from machinery and production networks.

## Screenshots

### PID Control Simulator

![Single-tank level control in Auto mode with a 65% setpoint, PID tuning controls, live trends and performance metrics](docs/screenshots/pid-control.png)

### Three Cascade Tank

![Three connected tanks and a reservoir during a 15-second BV-12 bypass pulse, with Tank 1 set to 380 mm and all vessel levels plotted below](docs/screenshots/three-cascade-tank.png)

## Run locally

Use Node.js 24 LTS and npm. Tested on this Mac with Node 24.24 and npm 11.21. From the project folder run

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the URL Vite prints, normally [http://127.0.0.1:5173](http://127.0.0.1:5173). Stop the server with Control-C. After installation only the dev command is needed. Fonts, icons and chart code are bundled locally.

| Command | Purpose |
| --- | --- |
| `npm test` | Vitest unit, loop and React component tests |
| `npm run typecheck` | Check strict TypeScript, including tests |
| `npm run lint` | Check ESLint rules |
| `npm run format:check` | Check source and test formatting |
| `npm run build` | Type-check and build static assets in dist |
| `npm run preview` | Serve the built app locally |

## Host on Vercel

1. Sign in to [Vercel](https://vercel.com/login), then open [Vercel Drop](https://vercel.com/drop).
2. Drag the prepared `virtual-process-plant.zip` onto the page. You can also upload the current `dist` folder after running `npm run build`. Upload just one of these.
3. Select your team, name the project `virtual-process-plant` and choose **Deploy**. Copy the production URL Vercel returns. The home page opens the PID simulator. Append `/#cascade` to the domain to open the three-tank plant directly.
4. For later changes, run `npm run build` in the project folder and drop the updated `dist` folder onto the existing project in your dashboard. The original ZIP is a snapshot. See the [Vercel Drop guide](https://vercel.com/docs/drop) for project updates.

Both simulators run in each visitor's browser with separate state. Register values are available for reference. The Modbus listener is a local Vite plugin and remains on the lab computer. Use the local startup instructions for PLC practice.

If you deploy from a Git repository or the CLI, use the project root containing `vercel.json`. It selects Vite, installs with `npm ci`, builds with `npm run build` and publishes `dist`. No environment variables are required.

## Navigation and preferences

Choose **PID Control Simulator** or **Three Cascade Tank** in the sidebar. Switching pages pauses the previous experiment, retains its state in memory and releases PLC control. The bottom gear opens **Application settings** for appearance and the shared Modbus TCP server. Each toolbar’s **Modbus addresses** dialog shows that plant’s map and live raw values. On the PID page, **Process settings** in the schematic header configures the tank. The controller header opens PID settings.

## Three Cascade Tank

Open [Three Cascade Tank](http://127.0.0.1:5173/#cascade) after starting Vite. The initial 2D view is ready at the nominal operating point. Press **Start** or pick an experiment and **Run preset**. Click a tank or its readout to select its controls. In 3D, drag or use the arrow keys to rotate, use the zoom buttons to inspect the pipework and press Home to reset the camera.

The simulation uses the rectangular tank dimensions and hydraulic arrangement from the WT-C / 02 design review. The original 3D illustration uses cylindrical sight vessels on a common skid. Its water heights show the fraction of each calibrated span. Use the process dimensions below for volume calculations. Select a floating label to open the corresponding controls or toggle labels with the tag icon. Pump P-101 draws from a 1200 × 650 × 400 mm reservoir and feeds three 400 × 330 × 465 mm tanks in series, vertically separated by 700 mm. The return runs from T3 to the reservoir. At 310 mm in each tank, each holds 40.92 L and the reservoir holds 133.24 L. Total starting water is 256 L, excluding pipe hold-up.

| Experiment | What to do |
| --- | --- |
| Circulation | Change a single setpoint on the Level tab. Compare downstream levels, main flows and valve positions. Each outlet uses its own direct-acting P, PI or PID controller. Switch to Manual for an independent valve command. |
| Bypass | BV-12 opens for 15 simulated seconds. Compare T1 and T2 while FT-12 measures only the main branch. Repeat on BV-23 with the 15 s button. |
| Heating | Apply up to 18.3 kW to T1 with a 50 °C target. Compare T1 and T2 arrival at 49 °C, 180 continuous seconds in the 49–50 °C band, peak and longest excursion above 50 °C. Review flags indicate above 52 °C or an excursion longer than 60 s. These are experiment criteria only. |
| Cooling | Start all vessels at 35 °C. The reservoir coil removes up to 12 kW toward 15 °C. Watch the temperature changes propagate. The power trace shows heat removal as negative. |
| Drainage | Select the source tank before running the preset. The pump, thermal equipment and bypasses stop. Upstream valves close, the selected and downstream valves fully open, and the simulator records the source tank’s empty time. |

**Run preset** clears history, loads the experiment commands and starts. **Reset** pauses at time zero with retained settings and commands, clears the recording and restarts the Bypass preset pulse when applicable. **Process settings** changes initial levels, starting temperature, Kvs and bypass capacity. **Heaters** adjusts the selected tank heater and the common heat limit. Open **Chiller** or click the reservoir to select On or Off, set cooling capacity and adjust the reservoir temperature setpoint. Switching off preserves those settings. Cooling is inhibited below 100 mm reservoir depth. The Cooling preset enables the coil automatically. Other presets switch it off. **Export CSV** saves the most recent hour of levels, targets, main and bypass flows, commands, temperatures and thermal powers at 0.1 s intervals.

### Model assumptions

The pump supplies 1.65 m³/h by default and cannot withdraw water below the 100 mm reservoir reserve. Free jets decouple the receiving depth from the upstream flow. Each main outlet uses available head (source depth plus 190 mm), a 50 mm pipe, lengths of 2.34, 2.39 and 2.32 m, a friction factor of 0.025 and a summed loss coefficient of 3.9. Valve pressure loss in kPa is 100 times the square of flow in m³/h divided by effective Kv squared. Kvs defaults to 20 with linear travel. Each bypass is modeled independently at 0.40 m³/h at 310 mm and scales with the square root of head. The valve curves, bypass capacity, thermal powers and interlocks are illustrative and require measured data for calibration.

The water and sensible heat balances advance together every 0.1 s. Each vessel is perfectly mixed, with 1 kg/L density and 4.186 kJ/(kg·K) heat capacity. Spills leave the model. The heater and heating records require more than 164 mm depth. The model omits stratification, residual water, air entrainment, line storage, sensor dynamics and ambient losses. Temperatures in an empty tank retain the last value in recorded data. Use depth to determine whether a temperature is meaningful.

Each controller samples every 0.5 s. Gains act on level as a percentage of 465 mm. The default PID gains are 3, 0.09 and 0.5, with derivative filtering and manual tracking. High level opens an outlet further. The simulator starts at a calculated valve bias that balances nominal circulation.

## Optional PLC lab over Modbus TCP

The simulator acts as the server. A PLC running a Modbus TCP **client** reads the simulated measurements and can write the single inlet command or the three cascade outlet commands for the selected plant. This app never initiates a connection to a PLC or writes to its outputs. Use a standalone training PLC with no physical actuators connected. Classic Modbus TCP here has no encryption or login. Keep it on an isolated lab network. The interface and single allowed peer address restrict reachability, but do not provide authentication.

1. Run `npm run dev -- --host 127.0.0.1` on the Mac and open the local URL in a browser on that Mac. If a server was running during the update, restart it. The bridge is also available through `npm run preview` after building. Serving the static dist files alone supports local simulation only.
2. Open **Application settings** from the bottom-left gear and find **Modbus TCP server**. The default Mac and peer addresses are both 127.0.0.1 for software on the same machine. For a physical PLC, select the Mac’s IPv4 address on the lab interface and enter the exact source IPv4 of the PLC. Do not expose the Vite web port to the network.
3. Choose an unused TCP port from 1024 to 65535 (default 1502) and a unit ID from 1 to 255 (default 1). Click **Start read-only server**. This opens a separate TCP listener on the selected interface. Configure the PLC client with that interface’s address, port and unit ID. One PLC connection and one browser session are supported at a time.
4. Close settings and open **Modbus addresses** in the PID toolbar. Start with FC03, zero-based offset 0, quantity 11. Compare PV and SP with the on-screen readings. Use 16-bit words, high byte first. For example, a target of 65% appears as 6500. Some PLC drivers use 40001 for offset 0. Check the addressing convention of your driver before applying any base offset.
5. For closed-loop practice, feed PV and SP into the PLC’s level controller. The inlet should close as PV rises above SP. Initialize the PLC output to the measured MV to reduce the initial jump. Close the address map. In the PID **Controller** panel, select **PLC** under **Valve source**. This pauses the simulation at 1× and enables writes. Write a command every 200–500 ms, even if unchanged. A value of 5000 requests 50% opening. Use FC06 or FC16 with quantity 1 at offset 10. Wait for **PLC · active** and press **Start** or **Resume**. Control authority stays with the browser for time, SP, disturbance and output limits.
6. Selecting **Local** or stopping the server during PLC control pauses and holds the last valve position in Manual. Select Auto to transfer back to the local PID. Stopping the read-only server does not interrupt local PID operation.

### PID Control Simulator holding registers

All registers support FC03. In this bank only offset 10 accepts writes, and only with PLC control selected. Divide scaled values by 100 to get engineering units unless noted. Signed fields use 16-bit two’s complement.

| Offset | Reference | Signal | Representation |
| ---: | ---: | --- | --- |
| 0 | 40001 | Measured level PV | 0–10000, % × 100 |
| 1 | 40002 | Target SP | 0–10000, % × 100 |
| 2 | 40003 | Actual MV after limits | 0–10000, % × 100 |
| 3 | 40004 | SP − PV | Signed pp × 100 |
| 4 | 40005 | Inlet | L/s × 100 |
| 5 | 40006 | Outlet excluding spill | L/s × 100 |
| 6 | 40007 | Additional demand | Signed L/s × 100 |
| 7 | 40008 | Process status | Bits 0 running, 1 local Auto, 2 empty, 3 full, 4 overflowing |
| 8 | 40009 | Simulated time | Tenths of a second, wraps modulo 65536 |
| 9 | 40010 | Control status | Bits 0 PLC writes enabled, 1 recent valid command |
| 10 | 40011 | Requested opening | 0–10000, % × 100. Last accepted request, check bit 1 of offset 9 for freshness |

### Three Cascade Tank holding registers

Use the same global server setup in steps 1–3. Read FC03 at zero-based offset 100, quantity 25. The two banks are separate. To give the PLC all three outlets, choose **Level → Valve source → PLC**. Initialize each command from its actual position. Send one FC16 write at offset 122, quantity 3, every 200–500 ms. All three unsigned values must be in range together. Wait for **PLC · active**, then start or resume at 1×. Returning to Local holds the three outlets in Manual. The pump, temperatures, bypass controls and setpoints stay local.

| Offset | Reference | Signal in register order | Representation |
| ---: | ---: | --- | --- |
| 100–103 | 40101–40104 | T1, T2, T3, reservoir depth | mm × 10 |
| 104–106 | 40105–40107 | T1, T2, T3 targets | mm × 10 |
| 107–112 | 40108–40113 | FT-IN, FT-12, FT-23, FT-33, BV-12, BV-23 | m³/h × 1000 |
| 113–115 | 40114–40116 | V-12, V-23, V-33 actual opening | % × 100 |
| 116–119 | 40117–40120 | T1, T2, T3, reservoir temperature | °C × 100 |
| 120 | 40121 | Process status | Bits 0 running, 1 reservoir low, 2 spill recorded, 3 BV-12 open, 4 BV-23 open |
| 121 | 40122 | Control status | Bits 0 PLC enabled, 1 fresh valve commands |
| 122–124 | 40123–40125 | V-12, V-23, V-33 requests | 0–10000, % × 100, check freshness at offset 121 |

### Shared link behavior

The bridge refreshes browser values roughly every 100 ms of wall time. A disconnect or two seconds without a valid write during PLC control pauses the experiment on the next synchronization. A fresh write and a local restart are required to resume. An idle TCP connection closes after 10 s. Keep the simulator tab visible. Hiding it stops the link. Losing the browser heartbeat for about two seconds closes the listener. This is an educational timing model with browser and network latency. It has no safety function.

Wrong unit IDs receive no response. Unsupported functions, illegal register addresses and invalid values return Modbus exception codes 01, 02 and 03 respectively. Writes during read-only monitoring return 06. If the connection fails, check the two IP addresses, port, unit ID, local firewall policy and whether another tab already owns the server. A PLC that only supports server mode cannot initiate this connection.

The implementation in `bridge/modbus.ts` handles TCP framing and register access. `bridge/plugin.ts` exposes a local same-origin session endpoint in Vite. `src/integration/` owns the register scaling, link status and control handoff. Each map is specific to this simulator. Protocol references are the [Modbus Application Protocol](https://www.modbus.org/file/secure/modbusprotocolspecification.pdf) and the [Modbus TCP/IP implementation guide](https://www.modbus.org/modbus-specifications).

## PID Control Simulator first experiment

1. The initial view has already simulated 38 seconds of a run from 25% to a 65% target. The initial trace comes from the real loop. Use **Reset** and **Start** to observe it from zero. Pause freezes simulated time. Speed scales the number of fixed steps per wall-clock second.
2. Set speed to 5×. Select **All** in Real-time trends and choose 120 s for a longer view. Hover to compare the sampled signals at a shared time. Shorter windows zoom in.
3. After settling, apply a +10 percentage point **Step change**. The inlet opens immediately. The measured level takes time to rise. Look for the derivative term braking the rise.
4. Apply a **Disturbance** of +5 L/s. The level falls before the controller restores it. At equilibrium the default 40 L/s valve needs an additional 12.5 percentage points of opening. Enter 0 to remove the disturbance.
5. Try **Manual**, move the valve, then return to **Auto**. The initial command matches the manual position. To compare P, PI and PID, use the same initial level, SP and load, reset after each tuning change and compare metrics.
6. Open **PID guide** for live sampled terms and **Since …** under Performance for definitions. Numeric edits commit on Enter or blur. The controller settings icon opens sample time, limits, filter and action. Process settings change the plant and integration step.

Reset clears time, controller states and recordings while retaining the chosen setpoint, demand adjustment, tuning, manual/automatic selection, manual valve command when applicable, and speed. Applying process settings also resets. Reload restores defaults, including the initial example. Appearance preferences persist in this browser. Modbus configuration is session-only and the server is off on startup. Export a CSV before reset or reload to keep a run.

## Tank and units

| Quantity | Default | Meaning |
| --- | ---: | --- |
| H | 2 m | Usable height |
| A | 0.5 m² | Constant cross-sectional area |
| V | 0.25 m³ initially | Liquid volume, bounded by 0 and A × H |
| h | 0.5 m initially | Level V / A |
| SP, PV | 65%, 25% initially | Target and measured fraction of height, PV = 100 h / H |
| MV | 0–100% | Commanded inlet valve opening |
| Qmax | 40 L/s | Flow at fully open inlet |
| C | 14 L/s/√m | Lumped gravity discharge coefficient |
| L | 0 L/s | Persistent extra demand, positive drains more, negative restricts drainage |
| Δt, Ts | 0.05 s, 0.2 s | Plant integration and controller sample intervals |

For an incompressible liquid in a vented tank, conservation of volume gives dV/dt = (Qin − Qout − Qspill) / 1000 in m³/s. The model calculates these instantaneous rates in L/s.

```text
Qin      = Qmax × MV / 100
Qdemand  = max(0, C × sqrt(h) + L)
Qout     = Qdemand when V > 0, otherwise min(Qin, Qdemand)
Qspill   = max(0, Qin − Qout) at capacity, otherwise 0
Vnext    = clamp(V + Δt × (Qin − Qout) / 1000, 0, A × H)
```

Forward Euler holds rates during each step. The volume clamp represents limited discharge at empty and discarded excess at full. Overflow is separate from regular outlet flow. The displayed flows are instantaneous at the recorded state, not averages over a boundary-crossing interval. The schematic opens in 2D. Select 3D for a rotatable Three.js cutaway with a water column driven by measured level. Drag horizontally for a full 360° orbit, or vertically to tilt toward the open top. This works with a mouse or touch even while paused. Focus the 3D canvas and use the arrow keys for keyboard rotation. Select **Reset view**, double-click the canvas or press Home to restore the front view and instrument diagram without resetting the simulation. Use the 2D/3D switch in the lower right to change views. If WebGL is unavailable the SVG schematic stays active. Both views use illustrative pipe speeds and fixed vessel proportions. The LT circle is the level transmitter and LIC is the level indicating controller.

Assumptions include constant inlet supply pressure, linear instantaneous valve, ideal level measurement, negligible transport delay, no sensor noise or valve stiction, and fixed geometry during a run. The disturbance is an imposed outlet demand independent of head. Coarse integration with a small tank and high flows can cause numerical chatter near the limits. Reduce Δt to check convergence. Some targets are unreachable with the selected limits and load.

## Discrete controller

Displayed error is SP − PV in percentage points (pp). Reverse action uses sign +1, direct uses −1. On this inlet a reverse controller closes the valve as PV rises. Direct action creates positive feedback and may push the tank to a limit.

```text
e       = sign × (SP − PV)
P       = Kp × e
ΔI      = Ki × e × Ts
slope   = (Tf × previousSlope + PV − previousPV) / (Tf + Ts)
D       = −sign × Kd × slope
MV      = clamp(bias + P + I + D, minimum, maximum)
```

The default gains are 2.4 output pp per level pp, 0.28 output pp per (level pp × s), and 1.2 output pp per (level pp/s). The derivative uses the measured level with a first-order filter (Tf = 0.3 s). A setpoint step therefore has no derivative kick. The integrator clips each increment to remaining output headroom in its direction. It can unwind while saturated. P disables both dynamic terms, PI disables D, and zero Ki clears I.

In manual mode the output is clamped, I is cleared and the bias tracks MV − P − D. The transfer sample preserves this bias calculation and valve position, even in P mode. Subsequent automatic samples keep the bias fixed until another manual transfer or reset. Live tuning, mode, SP and disturbance edits refresh the command at the current tick without integrating and restart the sample interval. Only manual-to-auto transfer is bumpless. The controller sample interval must be an integer multiple of Δt.

## Performance

Each SP or disturbance change begins a new assessment at the current PV. Reset starts at the configured initial level. Other changes, including gain and mode edits, keep the existing assessment. For a clean comparison, reset between trials. N/A indicates insufficient evidence. Times use the first qualifying simulation tick without interpolation.

Let S = SP − starting PV and progress = (PV − starting PV) / S. For |S| below 0.1 pp, the first three measures are undefined. This includes a load step starting exactly at target.

| Metric | Calculation |
| --- | --- |
| Rise time (s) | First 90% crossing minus first 10% crossing of signed progress, including falling steps |
| Settling time (s) | Entry into ±2% of absolute S around SP, after remaining inside for 10 s. A later exit invalidates the time |
| Overshoot (%) | 100 × largest positive excess of progress over 1 so far. Zero reported only after settling |
| Steady-state error (pp) | Mean signed error over 10 s if the measured range in that window is ≤ 0.2 pp. Slow drift can qualify |
| IAE (pp·s) | Sum of absolute error × Δt over completed steps |
| ISE (pp²·s) | Sum of squared error × Δt over completed steps |

## Architecture

React 19, strict TypeScript, Vite 8, Tailwind CSS 4, Lucide and Recharts. The simulation modules have no React dependency.

- `src/app` and `src/App.tsx` provide the shell, theme, application navigation, operator actions and display timer.
- `src/simulation/contracts.ts` defines ProcessModel and Controller. The session wires a Tank and PID into a Loop. A future controller can implement interval and sample(sp, pv, seconds), returning an object with mv. PID diagnostics are optional and default to zero for the recorder. Supply the new controller in the composition layer and adapt its controls and diagnostics. The loop, plant and clock stay unchanged.
- `src/cascade` contains the four-vessel balance, experiment presets, register scaling, thermal observations, schematic, Three.js rig and trend panel.
- `src/models/tank.ts` owns liquid state. `src/controllers/pid.ts` owns sampled controller state. Each tick advances the tank using the held MV, samples the new PV if due, updates metrics, then records the new state. The next interval uses the latest command.
- `src/simulation/loop.ts` accumulates elapsed simulated seconds and consumes whole fixed steps. The UI requests updates about ten times per second. Hidden tabs skip updates and a long stall contributes at most one wall second per callback. This avoids large catch-up bursts. The browser is not a hard real-time scheduler.
- `src/recording` holds a ten-minute circular history, at most 60,001 rows at Δt = 0.01 s. Same-tick edits replace the current row. CSV exports every retained sample with units in the header. Longer chart windows retain local extrema while reducing point count. The full history and metrics use every simulation tick.
- `src/analysis` keeps running totals and a separate ten-second stability window. `src/components` renders the controls, Three.js vessel, SVG instruments and synchronized trends. `src/learning` supplies live explanations and metric definitions.
- `tests` covers the model, independent PID, deterministic clock, response and export, loop substitution, tuning, disturbances, settings and theme.
