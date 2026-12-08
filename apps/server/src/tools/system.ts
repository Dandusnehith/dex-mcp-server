/**
 * GROUP 01 — System Intelligence tools.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerSystemTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleTool(
      "dex_system_overview",
      "Report Windows version, architecture, CPU, memory, uptime, and hostname.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "system",
      async () => {
        const os = require("os");
        const cpus = os.cpus();
        return {
          success: true,
          data: {
            platform: os.platform(),
            release: os.release(),
            version: os.version(),
            arch: os.arch(),
            hostname: os.hostname(),
            cpus: cpus.length,
            cpuModel: cpus[0] ? cpus[0].model : "unknown",
            totalmem: os.totalmem(),
            freemem: os.freemem(),
            uptimeSeconds: Math.floor(os.uptime()),
            uptimeReadable: formatUptime(os.uptime())
          }
        };
      }
    )
  );

  registry.register(
    new SimpleTool(
      "dex_system_health",
      "Report system health summary (memory pressure, uptime).",
      z.object({}),
      PERMISSION_READ,
      5000,
      "system",
      async () => {
        const os = require("os");
        const total = os.totalmem();
        const free = os.freemem();
        const usedPct = Math.round(((total - free) / total) * 100);
        return {
          success: true,
          data: {
            status: usedPct > 90 ? "degraded" : "healthy",
            memoryUsedPercent: usedPct,
            uptimeSeconds: Math.floor(os.uptime()),
            load: os.loadavg ? os.loadavg() : [0, 0, 0]
          }
        };
      }
    )
  );

  registry.register(
    new SimpleTool(
      "dex_computer_info",
      "Report detailed computer information.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "system",
      async () => {
        const os = require("os");
        const userInfo = os.userInfo();
        return {
          success: true,
          data: {
            hostname: os.hostname(),
            username: userInfo.username,
            homedir: userInfo.homedir,
            platform: os.platform(),
            release: os.release(),
            arch: os.arch(),
            type: os.type(),
            uptimeSeconds: Math.floor(os.uptime())
          }
        };
      }
    )
  );
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h + "h " + m + "m " + s + "s";
}

class SimpleTool extends DexTool {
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







