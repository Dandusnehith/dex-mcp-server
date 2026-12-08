/**
 * GROUP 05 — Windows Event Inspector tools.
 * Read-only Windows event log operations via wevtutil.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerEventTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleEventTool(
      "dex_events_read",
      "Read recent events from a permitted Windows event log (Application, System).",
      z.object({ log: z.enum(["Application", "System", "Security"]).default("Application"), count: z.number().int().positive().min(1).max(100).default(20) }),
      PERMISSION_READ,
      15000,
      "events",
      async (args) => {
        const { execSync } = require("child_process");
        const log = String(args.log);
        const count = Number(args.count) || 20;
        try {
          const out = execSync("wevtutil qe " + log + " /c:" + count + " /rd:true /f:text", { encoding: "utf8", timeout: 15000 }).trim();
          return { success: true, data: { log: log, count: count, text: out || "(no events)" } };
        } catch (err) {
          return { success: false, error: "Unable to read event log " + log + ": " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );

  registry.register(
    new SimpleEventTool(
      "dex_events_errors",
      "Read recent application error events.",
      z.object({ count: z.number().int().positive().min(1).max(100).default(20) }),
      PERMISSION_READ,
      15000,
      "events",
      async (args) => {
        const { execSync } = require("child_process");
        const count = Number(args.count) || 20;
        try {
          const out = execSync("wevtutil qe Application /c:" + count + " /rd:true /f:text /q:\"*[System[Level=2]]\"", { encoding: "utf8", timeout: 15000 }).trim();
          return { success: true, data: { log: "Application", level: "Error", count: count, text: out || "(no error events)" } };
        } catch (err) {
          return { success: false, error: "Unable to read application error events: " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );

  registry.register(
    new SimpleEventTool(
      "dex_events_filter",
      "Filter Windows event log entries by a keyword.",
      z.object({ log: z.enum(["Application", "System"]).default("Application"), keyword: z.string().min(1), count: z.number().int().positive().min(1).max(100).default(20) }),
      PERMISSION_READ,
      15000,
      "events",
      async (args) => {
        const { execSync } = require("child_process");
        const log = String(args.log);
        const keyword = String(args.keyword);
        const count = Number(args.count) || 20;
        try {
          const out = execSync("wevtutil qe " + log + " /c:" + count + " /rd:true /f:text", { encoding: "utf8", timeout: 15000 }).trim();
          const lines = out.split("\n").filter((l: string) => l.toLowerCase().includes(keyword.toLowerCase()));
          return { success: true, data: { log: log, keyword: keyword, count: count, matches: lines.length, text: lines.join("\n") || "(no matches)" } };
        } catch (err) {
          return { success: false, error: "Unable to filter event log: " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );
}

class SimpleEventTool extends DexTool {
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







