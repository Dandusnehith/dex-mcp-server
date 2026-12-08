/**
 * GROUP 30 — DEX Control Center tools.
 * Dashboard-facing health, registry, integration, process, error, permission, and config views.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerControlCenterTools(server: any, registry: any, config: any, deps: any): void {
  const reg = deps.registry;

  registry.register(
    new SimpleCCTool(
      "dex_control_server_health",
      "Report MCP server health: initialization state, transport, uptime.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        return {
          success: true,
          data: {
            server: "dex-mcp-server",
            version: "0.1.0-dev",
            transport: config.server.transport,
            httpEnabled: config.server.http.enabled,
            initialized: true,
            toolCount: reg.size(),
            timestamp: new Date().toISOString()
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_tool_registry",
      "Browse registered MCP tools with categories, permissions, and schemas.",
      z.object({ category: z.string().optional(), search: z.string().optional() }),
      PERMISSION_READ,
      5000,
      "control-center", async (args) => {
        let tools = reg.listTools();
        if (args.category) tools = tools.filter((t: any) => t.category === args.category);
        if (args.search) {
          const q = String(args.search).toLowerCase();
          tools = tools.filter((t: any) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
        }
        return { success: true, data: { count: tools.length, tools: tools } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_process_overview",
      "Report managed processes and recent command executions.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        let procs: any[] = [];
        try {
          procs = deps.db.getConnection().prepare("SELECT * FROM managed_processes ORDER BY started_at DESC LIMIT 50").all() as any[];
        } catch { /* table may not exist yet */ }
        return {
          success: true,
          data: {
            managedProcesses: procs.map((p) => ({ id: p.id, name: p.name, pid: p.pid, status: p.status, startedAt: p.started_at, exitCode: p.exit_code })),
            count: procs.length
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_integration_status",
      "Report integration states from the database.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        let integrations: any[] = [];
        try {
          integrations = deps.db.getConnection().prepare("SELECT * FROM integrations ORDER BY name ASC").all() as any[];
        } catch { /* table may not exist yet */ }
        return { success: true, data: { integrations: integrations.map((i) => ({ id: i.id, name: i.name, category: i.category, state: i.state, connected: i.state === "CONNECTED" || i.state === "VERIFIED", error: i.error })), count: integrations.length } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_recent_operations",
      "Report recent tool execution operations.",
      z.object({ limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      5000,
      "control-center", async (args) => {
        const limit = Math.min(Number(args.limit) || 50, 200);
        let ops: any[] = [];
        try {
          ops = deps.db.getConnection().prepare("SELECT * FROM execution_history ORDER BY started_at DESC LIMIT ?").all(limit) as any[];
        } catch { /* table may not exist yet */ }
        return { success: true, data: { operations: ops.map((o) => ({ id: o.id, tool: o.tool_name, success: o.success === 1, error: o.error, startedAt: o.started_at, durationMs: o.duration_ms })), count: ops.length } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_error_history",
      "Report recent error events from the audit log.",
      z.object({ limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      5000,
      "control-center", async (args) => {
        const limit = Math.min(Number(args.limit) || 50, 200);
        let events: any[] = [];
        try {
          events = deps.db.getConnection().prepare("SELECT * FROM audit_events WHERE event_type LIKE 'tool.error' ORDER BY created_at DESC LIMIT ?").all(limit) as any[];
        } catch { /* table may not exist yet */ }
        return { success: true, data: { errors: events.map((e) => ({ id: e.id, actor: e.actor, target: e.target, details: e.details, createdAt: e.created_at })), count: events.length } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_dev_env_status",
      "Report development environment detection summary.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "control-center", async () => {
        const { execSync } = require("child_process");
        const tools = ["node", "npm", "python", "pip", "git", "cmake", "java", "gradle", "cargo", "rustc", "blender", "devenv"];
        const results: Record<string, boolean> = {};
        for (const tool of tools) {
          try { execSync("where " + tool, { encoding: "utf8", timeout: 4000 }); results[tool] = true; } catch { results[tool] = false; }
        }
        return { success: true, data: { tools: results, timestamp: new Date().toISOString() } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_project_overview",
      "Report registered projects and their metadata.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        let projects: any[] = [];
        try {
          projects = deps.db.getConnection().prepare("SELECT * FROM projects ORDER BY updated_at DESC LIMIT 50").all() as any[];
        } catch { /* table may not exist yet */ }
        return { success: true, data: { projects: projects.map((p) => ({ id: p.id, name: p.name, path: p.path, updatedAt: p.updated_at })), count: projects.length } };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_permissions",
      "Report permission configuration and pending approvals.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        let pending: any[] = [];
        try {
          pending = deps.db.getConnection().prepare("SELECT * FROM pending_approvals WHERE status = 'pending' ORDER BY created_at ASC").all() as any[];
        } catch { /* table may not exist yet */ }
        return {
          success: true,
          data: {
            defaultLevel: config.permissions.defaultLevel,
            requireApprovalFor: config.permissions.requireApprovalFor,
            pendingApprovals: pending.map((p) => ({ id: p.id, operation: p.operation, createdAt: p.created_at, expiresAt: p.expires_at })),
            pendingCount: pending.length
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCCTool(
      "dex_control_config_public",
      "Report the public (non-secret) configuration for the dashboard.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "control-center", async () => {
        return {
          success: true,
          data: {
            transport: config.server.transport,
            dashboard: { host: config.dashboard.host, port: config.dashboard.port, authEnabled: config.dashboard.authEnabled },
            workspaces: config.workspaces.allowed.map((w: any) => ({ name: w.name, read: w.read, write: w.write })),
            loggingLevel: config.logging.level
          }
        };
      }
    )
  );
}

class SimpleCCTool extends DexTool {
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







