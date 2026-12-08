/**
 * GROUP 13 — Python Manager tools.
 * Detect Python, run approved Python files, inspect requirements and packages.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_EXECUTE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const QUOTE = String.fromCharCode(34);

export function registerPythonTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimplePyTool(
      "dex_python_detect",
      "Detect Python installations and versions.",
      z.object({}),
      PERMISSION_READ,
      10000,
      "python", async () => {
        const { execSync } = require("child_process");
        const result: Record<string, { found: boolean; version?: string; path?: string }> = {};
        for (const tool of ["python", "python.exe", "py", "py.exe", "pip", "pip.exe"]) {
          try {
            const resolved = execSync("where " + tool, { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
            if (resolved) {
              const out = execSync(QUOTE + resolved + QUOTE + " --version", { encoding: "utf8", timeout: 6000 }).trim();
              result[tool] = { found: true, version: out.split("\n")[0], path: resolved };
            } else {
              result[tool] = { found: false };
            }
          } catch {
            result[tool] = { found: false };
          }
        }
        return { success: true, data: { tools: result } };
      }
    )
  );

  registry.register(
    new SimplePyTool(
      "dex_python_run_file",
      "Run an approved Python file within an approved workspace. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), python: z.string().default("python"), args: z.array(z.string()).default([]), timeoutMs: z.number().int().positive().default(300000) }),
      PERMISSION_EXECUTE,
      600000,
      "python", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const timeoutMs = Math.min(Number(args.timeoutMs) || 300000, (config.execution && config.execution.maxTimeoutMs) || 600000);
        const { spawnSync } = require("child_process");
        const pathModule = require("path");
        const result = spawnSync(String(args.python), [resolvedPath, ...(Array.isArray(args.args) ? args.args : [])], { cwd: pathModule.dirname(resolvedPath), encoding: "utf8", timeout: timeoutMs });
        return {
          success: (result.status ?? -1) === 0,
          data: { path: resolvedPath, python: args.python, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
        };
      }
    )
  );

  registry.register(
    new SimplePyTool(
      "dex_python_list_packages",
      "List installed Python packages via pip.",
      z.object({ python: z.string().default("pip") }),
      PERMISSION_READ,
      60000,
      "python", async (args) => {
        const { execSync } = require("child_process");
        try {
          const out = execSync(String(args.python) + " list --format=columns", { encoding: "utf8", timeout: 60000 }).trim();
          const lines = out.split("\n").slice(2);
          const packages = lines.map((l: string) => {
            const parts = l.trim().split(/\s+/);
            return { name: parts[0], version: parts[1] };
          });
          return { success: true, data: { packages: packages, count: packages.length } };
        } catch (err) {
          return { success: false, error: "Unable to list packages: " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );

  registry.register(
    new SimplePyTool(
      "dex_python_inspect_requirements",
      "Inspect a requirements.txt file within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "python", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "requirements.txt not found: " + resolvedPath };
        }
        const lines = fs.readFileSync(resolvedPath, "utf8").split("\n");
        return { success: true, data: { path: resolvedPath, lines: lines.filter((l: string) => l.trim() && !l.trim().startsWith("#")) } };
      }
    )
  );
}

class SimplePyTool extends DexTool {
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




