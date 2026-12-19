import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";
import { performance } from "node:perf_hooks";
import type { Plugin, ViteDevServer, PreviewServer } from "vite";
import { ModbusPlant, timeoutMs } from "./modbus.ts";

function addresses() {
  return [
    ...new Set([
      "127.0.0.1",
      ...Object.values(networkInterfaces()).flatMap((entries) =>
        (entries ?? [])
          .filter((item) => item.family === "IPv4" && !item.internal)
          .map((item) => item.address),
      ),
    ]),
  ];
}
function install(server: ViteDevServer | PreviewServer) {
  let active: { id: string; plant: ModbusPlant; updated: number } | undefined;
  function stop() {
    active?.plant.close();
    active = undefined;
  }
  const lease = setInterval(() => {
    if (active && performance.now() - active.updated > timeoutMs) stop();
  }, 200);
  lease.unref();
  server.httpServer?.once("close", () => {
    clearInterval(lease);
    stop();
  });
  server.middlewares.use("/__tank_modbus", async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const send = (body: object, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    const host = req.headers.host ?? "";
    const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
      req.socket.remoteAddress ?? "",
    );
    if (
      req.method !== "POST" ||
      !local ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      req.headers.origin !== "http://" + host ||
      req.headers["x-tank-bridge"] !== "1"
    ) {
      send({ error: "Use the local HTTP simulator on this Mac." }, 403);
      return;
    }
    try {
      let text = "";
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 2048) {
          send({ error: "Request too large" }, 413);
          return;
        }
      }
      const {
        action,
        id,
        config,
        values,
        enabled,
        cascade,
        cascadeEnabled,
        generation,
      } = JSON.parse(text);
      if (action === "interfaces") {
        send({ addresses: addresses() });
        return;
      }
      if (typeof id !== "string" || id.length < 16) throw Error();
      if (action === "start") {
        if (active) {
          send(
            {
              error:
                "A server is already active. Stop it in the other tab or wait for its session to expire.",
            },
            409,
          );
          return;
        }
        const { host, port, peer, unit } = config;
        if (
          !addresses().includes(host) ||
          !isIPv4(peer) ||
          !Number.isInteger(port) ||
          port < 1024 ||
          port > 65535 ||
          !Number.isInteger(unit) ||
          unit < 1 ||
          unit > 255
        )
          throw Error();
        const plant = new ModbusPlant({ host, port, peer, unit });
        active = { plant, id, updated: performance.now() };
        try {
          await plant.listen();
        } catch {
          if (active?.plant === plant) stop();
          send(
            {
              error:
                "Cannot bind this interface or port. Choose another available port.",
            },
            409,
          );
          return;
        }
        send({ ok: true });
        return;
      }
      if (!active || active.id !== id) {
        send({ error: "Session expired. Start the server again." }, 409);
        return;
      }
      if (action === "stop") {
        stop();
        send({ ok: true });
        return;
      }
      if (
        action !== "sync" ||
        !Array.isArray(values) ||
        values.length !== 9 ||
        !values.every(Number.isInteger) ||
        typeof enabled !== "boolean" ||
        !Array.isArray(cascade) ||
        cascade.length !== 21 ||
        !cascade.every(Number.isInteger) ||
        typeof cascadeEnabled !== "boolean" ||
        (enabled && cascadeEnabled) ||
        !Number.isSafeInteger(generation)
      )
        throw Error();
      active.updated = performance.now();
      send(
        active.plant.update(
          values,
          enabled,
          cascade,
          cascadeEnabled,
          generation,
        ),
      );
    } catch {
      send({ error: "Invalid bridge configuration or register values." }, 400);
    }
  });
}
export function modbus(): Plugin {
  return {
    name: "tank-modbus",
    configureServer: install,
    configurePreviewServer: install,
  };
}
