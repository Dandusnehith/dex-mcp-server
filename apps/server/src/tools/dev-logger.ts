/**
 * GROUP 21 — Development Logger tools.
 * Read execution and audit logs, export diagnostic reports.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerDevLoggerTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;
  const audit = deps.auditLogger;

  registry.register(
    new SimpleLogTool(
      "dex_logs_recent",
      "Read recent tool execution records from the execution history.",
      z.object({ limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      5000,
      "logs", async (args) => {
        const limit = Math.min(Number(args.limit) || 50, 500);
        let rows: any[] = [];
        try {
          rows = db.getConnection().prepare("SELECT * FROM execution_history ORDER BY started_at DESC LIMIT ?").all(limit) as any[];
        } catch {
          rows = [];
        }
        return { success: true, data: { executions: rows.map((r) => ({ id: r.id, tool: r.tool_name, success: r.success === 1, error: r.error, startedAt: r.started_at, durationMs: r.duration_ms })), count: rows.length } };
      }
    )
  );

  registry.register(
    new SimpleLogTool(
      "dex_logs_errors",
      "Read recent error events from the audit log.",
      z.object({ limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      5000,
      "logs", async (args) => {
        const limit = Math.min(Number(args.limit) || 50, 500);
        let rows: any[] = [];
        try {
          rows = await audit.query({ limit: limit });
        } catch {
          rows = [];
        }
        return { success: true, data: { events: rows, count: rows.length } };
      }
    )
  );

  registry.register(
    new SimpleLogTool(
      "dex_logs_export",
      "Export a diagnostic report containing recent executions and audit events.",
      z.object({ limit: z.number().int().positive().default(100) }),
      PERMISSION_READ,
      5000,
      "logs", async (args) => {
        const limit = Math.min(Number(args.limit) || 100, 500);
        let executions: any[] = [];
        try {
          executions = db.getConnection().prepare("SELECT * FROM execution_history ORDER BY started_at DESC LIMIT ?").all(limit) as any[];
        } catch {
          executions = [];
        }
        let events: any[] = [];
        try {
          events = await audit.query({ limit: limit });
        } catch {
          events = [];
        }
        return {
          success: true,
          data: {
            generatedAt: new Date().toISOString(),
            executions: executions.map((r) => ({ tool: r.tool_name, success: r.success === 1, error: r.error, startedAt: r.started_at })),
            executionCount: executions.length,
            events: events,
            eventCount: events.length
          }
        };
      }
    )
  );
}

class SimpleLogTool extends DexTool {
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







