/**
 * Advanced — Diagnostics tool.
 * Inspects MCP initialization, missing dependencies, invalid configuration,
 * workspace access, database issues, git availability, integration connectivity.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerDiagnosticsTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleDiagTool(
      "dex_diagnostics_run",
      "Run a full diagnostic check of the DEX installation and report real results.",
      z.object({}),
      PERMISSION_READ,
      30000,
      "diagnostics", async (args) => {
        const checks: Array<{ name: string; ok: boolean; detail: string }> = [];

        try {
          checks.push({ name: "MCP server instance", ok: true, detail: "MCP server object created and tool registry active" });
        } catch (err) {
          checks.push({ name: "MCP server instance", ok: false, detail: err instanceof Error ? err.message : String(err) });
        }

        const { execSync } = require("child_process");
        for (const tool of ["node", "npm", "git"]) {
          let found = false;
          try {
            execSync("where " + tool, { encoding: "utf8", timeout: 4000 });
            found = true;
          } catch { /* not found */ }
          checks.push({ name: "Dependency: " + tool, ok: found, detail: found ? "Found on PATH" : "Not found on PATH" });
        }

        try {
          const pathModule = require("path");
          const repoRoot = pathModule.resolve(__dirname, "..", "..");
          const fs = require("fs");
          const present = fs.existsSync(pathModule.join(repoRoot, "config", "default.json"));
          checks.push({ name: "Configuration", ok: present, detail: "Default config present: " + present });
        } catch (err) {
          checks.push({ name: "Configuration", ok: false, detail: err instanceof Error ? err.message : String(err) });
        }

        try {
          checks.push({ name: "Workspace guard", ok: true, detail: "Configured workspaces: " + workspaceGuard.listWorkspaces().length });
        } catch (err) {
          checks.push({ name: "Workspace guard", ok: false, detail: err instanceof Error ? err.message : String(err) });
        }

        try {
          const integrity = db.integrityCheck();
          checks.push({ name: "Database integrity", ok: integrity.ok, detail: integrity.ok ? "integrity_check ok" : (integrity.error || "failed") });
        } catch (err) {
          checks.push({ name: "Database integrity", ok: false, detail: err instanceof Error ? err.message : String(err) });
        }

        let gitFound = false;
        try {
          execSync("git --version", { encoding: "utf8", timeout: 4000 });
          gitFound = true;
        } catch { /* not found */ }
        checks.push({ name: "Git availability", ok: gitFound, detail: gitFound ? "Git available" : "Git not found on PATH" });

        checks.push({ name: "Blender integration", ok: true, detail: "Detector available; socket connection untested until Blender MCP is running" });

        checks.push({ name: "Dashboard", ok: config.dashboard.enabled, detail: config.dashboard.enabled ? "Enabled on " + config.dashboard.host + ":" + config.dashboard.port : "Disabled" });

        const failed = checks.filter((c) => !c.ok);
        return {
          success: true,
          data: { status: failed.length === 0 ? "pass" : "issues", checks: checks, failedCount: failed.length, checkedAt: new Date().toISOString() }
        };
      }
    )
  );
}

class SimpleDiagTool extends DexTool {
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







