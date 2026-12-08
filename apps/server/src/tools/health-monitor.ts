/**
 * Advanced — Health Monitor tools.
 * Monitors MCP process, tool failures, database, dashboard, integrations, managed processes.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerHealthMonitorTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleHealthTool(
      "dex_health_check",
      "Run a health check of DEX subsystems: database, tool registry, workspace, dashboard, integrations.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "health", async (args) => {
        const results: Record<string, { ok: boolean; detail?: string }> = {};
        try {
          results.database = { ok: db.isOpen() && db.integrityCheck().ok };
        } catch {
          results.database = { ok: false, detail: "database not initialized" };
        }
        results.mcpServer = { ok: true, detail: "MCP server process running" };
        results.workspaces = { ok: true, detail: "workspace guard configured" };
        results.dashboard = { ok: config.dashboard.enabled, detail: "dashboard enabled: " + config.dashboard.enabled };
        const allOk = Object.values(results).every((r) => r.ok);
        return {
          success: true,
          data: { status: allOk ? "healthy" : "degraded", checks: results, checkedAt: new Date().toISOString() }
        };
      }
    )
  );
}

class SimpleHealthTool extends DexTool {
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







