import { createServer, type Socket } from "node:net";
import { performance } from "node:perf_hooks";

export const timeoutMs = 2000;
export type LinkConfig = {
  host: string;
  peer: string;
  port: number;
  unit: number;
};

// Two virtual plants share one PLC connection. All addresses are zero-based holding registers.
export class ModbusPlant {
  private socket?: Socket;
  private registers = Array<number>(9).fill(0);
  private lastWrite = -Infinity;
  private generation = -1;
  private command = 0;
  private cascade = Array<number>(21).fill(0);
  private valves = [0, 0, 0];
  private cascadeEnabled = false;
  private enabled = false;
  private config: LinkConfig;
  private server = createServer((socket) => this.accept(socket));

  constructor(config: LinkConfig) {
    this.config = config;
  }

  listen() {
    return new Promise<void>((resolve, reject) => {
      this.server.on("error", reject);
      this.server.listen(this.config.port, this.config.host, () => resolve());
    });
  }
  close() {
    this.enabled = false;
    this.cascadeEnabled = false;
    this.socket?.destroy();
    this.server.close();
  }
  update(
    values: number[],
    enabled: boolean,
    cascade: number[],
    cascadeEnabled: boolean,
    generation: number,
  ) {
    this.registers = values;
    this.cascade = cascade;
    // Even a rapid Local → PLC change between syncs requires a new write.
    if (
      this.generation !== generation ||
      this.enabled !== enabled ||
      this.cascadeEnabled !== cascadeEnabled
    )
      this.lastWrite = -Infinity;
    this.generation = generation;
    this.cascadeEnabled = cascadeEnabled;
    this.enabled = enabled;
    return {
      connected: !!this.socket,
      command: this.enabled && this.fresh ? this.command : null,
      valves: this.cascadeEnabled && this.fresh ? this.valves : null,
    };
  }
  private get fresh() {
    return (
      (this.enabled || this.cascadeEnabled) &&
      !!this.socket &&
      performance.now() - this.lastWrite < timeoutMs
    );
  }
  private accept(socket: Socket) {
    if (socket.remoteAddress !== this.config.peer || this.socket) {
      socket.destroy();
      return;
    }
    this.socket = socket;
    socket.setNoDelay(true);
    socket.setTimeout(10000, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      this.socket = undefined;
      this.lastWrite = -Infinity;
    });
    let pending = Buffer.alloc(0);
    socket.on("data", (chunk: Buffer) => {
      pending = Buffer.concat([pending, chunk]);
      // TCP can split a frame across reads or combine several frames in one read.
      while (pending.length >= 7) {
        const length = pending.readUInt16BE(4);
        if (pending.readUInt16BE(2) !== 0 || length < 2 || length > 254) {
          socket.destroy();
          return;
        }
        if (pending.length < 6 + length) return;
        const request = pending.subarray(0, 6 + length);
        pending = pending.subarray(6 + length);
        if (request[6] !== this.config.unit) continue;
        const reply = this.handle(request.subarray(7));
        const header = Buffer.from(request.subarray(0, 7));
        header.writeUInt16BE(reply.length + 1, 4);
        if (socket.writableLength > 16384) {
          socket.destroy();
          return;
        }
        socket.write(Buffer.concat([header, reply]));
      }
    });
  }
  private handle(pdu: Buffer) {
    const fc = pdu[0];
    const exception = (code: number) => Buffer.from([fc | 0x80, code]);
    if (fc !== 3 && fc !== 6 && fc !== 16) return exception(1);
    if (pdu.length < 5) return exception(3);
    const offset = pdu.readUInt16BE(1),
      field = pdu.readUInt16BE(3);
    if (fc === 3) {
      if (pdu.length !== 5 || field < 1 || field > 125) return exception(3);
      const index = offset >= 100 ? offset - 100 : offset;
      const values =
        offset >= 100
          ? [
              ...this.cascade,
              (this.cascadeEnabled ? 1 : 0) |
                (this.cascadeEnabled && this.fresh ? 2 : 0),
              ...this.valves,
            ]
          : [
              ...this.registers,
              (this.enabled ? 1 : 0) | (this.enabled && this.fresh ? 2 : 0),
              this.command,
            ];
      if (index + field > values.length) return exception(2);
      const result = Buffer.alloc(2 + 2 * field);
      result[0] = 3;
      result[1] = 2 * field;
      for (let i = 0; i < field; i++)
        result.writeUInt16BE(values[index + i] & 0xffff, 2 + i * 2);
      return result;
    }
    if (offset === 122 && fc === 16) {
      if (field !== 3 || pdu.length !== 12 || pdu[5] !== 6) return exception(3);
      const next = [6, 8, 10].map((i) => pdu.readUInt16BE(i));
      if (next.some((n) => n > 10000)) return exception(3);
      if (!this.cascadeEnabled) return exception(6);
      this.valves = next;
      this.lastWrite = performance.now();
      return pdu.subarray(0, 5);
    }
    if (offset !== 10) return exception(2);
    if (
      fc === 6
        ? pdu.length !== 5
        : pdu.length !== 8 || field !== 1 || pdu[5] !== 2
    )
      return exception(3);
    const value = fc === 6 ? field : pdu.readUInt16BE(6);
    if (value > 10000) return exception(3);
    if (!this.enabled) return exception(6);
    this.command = value;
    this.lastWrite = performance.now();
    return pdu.subarray(0, 5);
  }
}
