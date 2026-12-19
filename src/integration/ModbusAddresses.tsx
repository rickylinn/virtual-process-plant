import { isLocalLab, registers, registerMap } from "./plc";
import type { Session } from "../simulation/session";

export function ModbusAddresses({
  s,
  command,
}: {
  s: Session;
  command: number | null;
}) {
  const values = registers(s);
  return (
    <>
      <h3>Holding registers</h3>
      {!isLocalLab() && (
        <p>
          Live simulation values only. PLC access requires the local simulator.
        </p>
      )}
      <p>
        Use the address or the zero-based offset your PLC driver expects. Read
        with FC03. Write only to 40011 (offset 10) with FC06 or FC16. Send 5000
        for 50% opening. Signed values use two’s complement.
      </p>
      <div className="register-scroll">
        <table
          className="registers"
          aria-label="PID holding register addresses"
        >
          <thead>
            <tr>
              <th>Address</th>
              <th>Offset</th>
              <th>Signal</th>
              <th>Scale</th>
              <th>Raw</th>
            </tr>
          </thead>
          <tbody>
            {registerMap.map(([name, unit], i) => (
              <tr key={name}>
                <td>{40001 + i}</td>
                <td>{i}</td>
                <td>{name}</td>
                <td>{unit}</td>
                <td>
                  {i === 9
                    ? Number(s.external) + 2 * Number(s.ready)
                    : i === 10
                      ? (command ?? "—")
                      : values[i] & 65535}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Status bits 0–4 indicate running, local Auto, empty, full and overflow.
        Control bits 0 and 1 indicate PLC enabled and command fresh.
      </p>
    </>
  );
}
