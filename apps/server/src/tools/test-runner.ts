/**
 * GROUP 17 — Test Runner tools.
 * Detect test frameworks and run configured tests.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_EXECUTE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerTestRunnerTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleTestTool(
      "dex_test_detect",
      "Detect test frameworks and test files in a project within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "test-runner", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const frameworks: string[] = [];
        const testFiles: string[] = [];
        const pkg = path.join(resolvedPath, "package.json");
        if (fs.existsSync(pkg)) {
          try {
            const content = JSON.parse(fs.readFileSync(pkg, "utf8"));
            const deps = { ...(content.dependencies || {}), ...(content.devDependencies || {}) };
            if (deps.jest) frameworks.push("jest");
            if (deps.vitest) frameworks.push("vitest");
            if (deps.mocha) frameworks.push("mocha");
            if (deps["@types/jest"]) frameworks.push("jest-types");
          } catch {
            // ignore parse errors
          }
        }
        function walk(dir: string): void {
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            if (["node_modules", ".git", "dist", "build", "coverage", ".cache"].includes(entry.toLowerCase())) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try { stat = fs.statSync(full); } catch { continue; }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) { walk(full); continue; }
            const name = entry.toLowerCase();
            if (name.includes("test") || name.includes("spec")) testFiles.push(full);
          }
        }
        walk(resolvedPath);
        return { success: true, data: { path: resolvedPath, frameworks: frameworks, testFiles: testFiles, count: testFiles.length } };
      }
    )
  );

  registry.register(
    new SimpleTestTool(
      "dex_test_run",
      "Run the project test command within an approved workspace. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), command: z.string().default("npm.cmd test"), timeoutMs: z.number().int().positive().default(600000) }),
      PERMISSION_EXECUTE,
      600000,
      "test-runner", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const timeoutMs = Math.min(Number(args.timeoutMs) || 600000, (config.execution && config.execution.maxTimeoutMs) || 600000);
        const { spawnSync } = require("child_process");
        const parts = String(args.command).split(/\s+/);
        const result = spawnSync(parts[0], parts.slice(1), { cwd: resolvedPath, encoding: "utf8", timeout: timeoutMs });
        return {
          success: (result.status ?? -1) === 0,
          data: { path: resolvedPath, command: args.command, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
        };
      }
    )
  );
}

class SimpleTestTool extends DexTool {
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







