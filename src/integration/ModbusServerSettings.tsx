import { useEffect, useState } from "react";
import { isLocalLab, request, type PlcLink } from "./plc";

export function ModbusServerSettings({
  link,
  refresh,
}: {
  link: PlcLink;
  refresh: () => void;
}) {
  const [ips, setIps] = useState<string[]>([]);
  const [problem, setProblem] = useState("");
  const c = link.config;
  useEffect(() => {
    if (!isLocalLab()) return;
    request<{ addresses: string[] }>("interfaces")
      .then((result) => setIps(result.addresses))
      .catch((e) => setProblem(String(e)));
  }, []);
  if (!isLocalLab()) {
    return (
      <p>
        This hosted simulator shows the live register map for each plant. To
        connect a PLC, run the simulator locally on the lab computer and open
        Application settings there.
      </p>
    );
  }
  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const pending = link.start();
          refresh();
          await pending;
          refresh();
        }}
      >
        <fieldset className="connection" disabled={!!link.id || link.busy}>
          <label className="formrow">
            Server IP address
            <select
              value={c.host}
              onChange={(e) => {
                c.host = e.target.value;
                c.peer = c.host === "127.0.0.1" ? c.host : "";
                refresh();
              }}
            >
              {ips.map((ip) => (
                <option key={ip}>{ip}</option>
              ))}
            </select>
          </label>
          <label className="formrow">
            Allowed PLC IPv4
            <input
              required
              type="text"
              placeholder="PLC address"
              value={c.peer}
              onChange={(e) => {
                c.peer = e.target.value.trim();
                refresh();
              }}
            />
          </label>
          <label className="formrow">
            TCP port
            <input
              type="number"
              required
              min={1024}
              max={65535}
              defaultValue={c.port}
              onChange={(e) => {
                c.port = +e.target.value;
                refresh();
              }}
            />
          </label>
          <label className="formrow">
            Unit ID
            <input
              type="number"
              required
              min={1}
              max={255}
              defaultValue={c.unit}
              onChange={(e) => (c.unit = +e.target.value)}
            />
          </label>
        </fieldset>
        <div className="server-address">
          <span>Server address</span>
          <code>
            {c.host}:{c.port || "—"}
          </code>
        </div>
        {!link.id && (
          <>
            <p>
              Localhost is for a software PLC. For hardware, choose this Mac’s
              lab interface and enter the PLC address. Use only on an isolated
              training network. Modbus TCP has no login or encryption here.
            </p>
            <button
              type="submit"
              className="primary"
              disabled={!ips.includes(c.host) || link.busy}
            >
              {link.busy ? "Starting…" : "Start read-only server"}
            </button>
          </>
        )}
      </form>
      {link.id && (
        <>
          <div className="between">
            <strong role="status">{link.status}</strong>
            <button
              className="outline"
              onClick={() => {
                link.stop();
                refresh();
              }}
            >
              Stop server
            </button>
          </div>
          <p>
            Choose the valve source on the active plant page. Keep this tab
            visible to keep the server running.
          </p>
        </>
      )}
      {(problem || link.error) && (
        <p role="alert" className="warning">
          {problem || link.error}
        </p>
      )}
    </>
  );
}
