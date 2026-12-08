/**
 * GROUP 25 — Blender Integration tools.
 * Detects Blender, reports version, and tests a configured MCP socket connection honestly.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

const QUOTE = String.fromCharCode(34);

export function registerBlenderTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleBlenderTool(
      "dex_blender_detect",
      "Detect Blender installations on this machine.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "blender", async () => {
        const { execSync } = require("child_process");
        const candidates: Array<{ found: boolean; path?: string; version?: string }> = [];
        try {
          const resolved = execSync("where blender", { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
          if (resolved) {
            let version = "unknown";
            try {
              const out = execSync(QUOTE + resolved + QUOTE + " --version", { encoding: "utf8", timeout: 10000 }).trim();
              const m = out.match(/Blender\s+([\d.]+)/);
              version = m ? m[1] : out.split("\n")[0];
            } catch {
              /* version unreadable */
            }
            candidates.push({ found: true, path: resolved, version: version });
          }
        } catch {
          candidates.push({ found: false });
        }
        const common = ["C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe", "C:\\Program Files\\Blender Foundation\\Blender\\blender.exe"];
        const fs = require("fs");
        for (const c of common) {
          if (fs.existsSync(c) && !candidates.some((x) => x.path === c)) {
            candidates.push({ found: true, path: c, version: "unknown" });
          }
        }
        return { success: true, data: { blender: candidates, configuredEndpoint: (config.integrations && config.integrations.blender) || null } };
      }
    )
  );

  registry.register(
    new SimpleBlenderTool(
      "dex_blender_connection_test",
      "Test the configured Blender MCP socket connection. Reports the real result; never fakes connectivity.",
      z.object({ host: z.string().default("127.0.0.1"), port: z.number().int().positive().default(9876), timeoutMs: z.number().int().positive().default(3000) }),
      PERMISSION_READ,
      10000,
      "blender", async (args) => {
        const net = require("net");
        const host = String(args.host);
        const port = Number(args.port) || 9876;
        const timeoutMs = Math.min(Number(args.timeoutMs) || 3000, 10000);
        return await new Promise<{ success: boolean; data: { host: string; port: number; connected: boolean; error?: string } }>((resolve) => {
          const socket = new net.Socket();
          let done = false;
          const onDone = (connected: boolean, error?: string) => {
            if (done) return;
            done = true;
            socket.destroy();
            resolve({ success: true, data: { host: host, port: port, connected: connected, error: error } });
          };
          socket.setTimeout(timeoutMs);
          socket.on("connect", () => onDone(true));
          socket.on("error", (err: any) => onDone(false, err.message));
          socket.on("timeout", () => onDone(false, "connection timed out"));
          socket.connect(port, host);
        });
      }
    )
  );

  registry.register(
    new SimpleBlenderTool(
      "dex_blender_version",
      "Report the version of the detected Blender executable.",
      z.object({ path: z.string().optional() }),
      PERMISSION_READ,
      15000,
      "blender", async (args) => {
        const { execSync } = require("child_process");
        const blenderPath = String(args.path || "blender");
        try {
          const out = execSync(QUOTE + blenderPath + QUOTE + " --version", { encoding: "utf8", timeout: 15000 }).trim();
          const m = out.match(/Blender\s+([\d.]+)/);
          return { success: true, data: { path: blenderPath, version: m ? m[1] : out.split("\n")[0], raw: out.split("\n")[0] } };
        } catch (err) {
          return { success: false, error: "Unable to get Blender version: " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );
}

class SimpleBlenderTool extends DexTool {
  declare readonly name: string;
  declare readonly description: string;
  declare readonly inputSchema: z.ZodTypeAny;
  declare readonly permission: string;
  declare readonly timeoutMs: number;
  declare readonly category: string;
  declare readonly destructive: boolean;
  declare readonly requiresApproval: boolean;
  private readonly runFn: (args: any) => Promise<{ success: boolean; data?: unknown; error?: string; metadata?: Record<string, unknown> }>;

  constructor(
    name: string,
    description: string,
    schema: z.ZodTypeAny,
    permission: string,
    timeoutMs: number,
    category: string,
    runFn: (args: any) => Promise<{ success: boolean; data?: unknown; error?: string; metadata?: Record<string, unknown> }>
  ) {
    super({ auditLogger: null });
    this.name = name;
    this.description = description;
    this.inputSchema = schema;
    this.permission = permission;
    this.timeoutMs = timeoutMs;
    this.category = category;
    this.destructive = false;
    this.requiresApproval = false;
    this.runFn = runFn;
  }

  async run(args: any): Promise<{ success: boolean; data?: unknown; error?: string; metadata?: Record<string, unknown> }> {
    try {
      const result = await this.runFn(args);
      return this.ok(result.data, result);
    } catch (err) {
      return this.fail(err instanceof Error ? err.message : String(err));
    }
  }
}







