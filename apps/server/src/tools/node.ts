/**
 * GROUP 12 — Node.js Manager tools.
 * Detect Node.js and npm, inspect package.json, list and run approved scripts.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_EXECUTE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const QUOTE = String.fromCharCode(34);

export function registerNodeTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleNodeTool(
      "dex_node_detect",
      "Detect Node.js and npm installations and versions.",
      z.object({}),
      PERMISSION_READ,
      10000,
      "node", async () => {
        const { execSync } = require("child_process");
        const result: Record<string, { found: boolean; version?: string; path?: string }> = {};
        for (const tool of ["node", "npm", "npx"]) {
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
    new SimpleNodeTool(
      "dex_node_package_inspect",
      "Inspect a package.json file within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "node", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "package.json not found: " + resolvedPath };
        }
        const content = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        return {
          success: true,
          data: {
            path: resolvedPath,
            name: content.name,
            version: content.version,
            description: content.description,
            scripts: content.scripts || {},
            dependencies: content.dependencies || {},
            devDependencies: content.devDependencies || {},
            engines: content.engines || {}
          }
        };
      }
    )
  );

  registry.register(
    new SimpleNodeTool(
      "dex_node_list_scripts",
      "List npm scripts defined in a package.json within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "node", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "package.json not found: " + resolvedPath };
        }
        const content = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        const scripts = content.scripts || {};
        return {
          success: true,
          data: { path: resolvedPath, scripts: Object.entries(scripts).map(([name, cmd]) => ({ name: name, command: String(cmd) })) }
        };
      }
    )
  );

  registry.register(
    new SimpleNodeTool(
      "dex_node_run_script",
      "Run an npm script within an approved workspace. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), script: z.string().min(1), args: z.array(z.string()).default([]), timeoutMs: z.number().int().positive().default(300000) }),
      PERMISSION_EXECUTE,
      600000,
      "node", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const timeoutMs = Math.min(Number(args.timeoutMs) || 300000, (config.execution && config.execution.maxTimeoutMs) || 600000);
        const { spawnSync } = require("child_process");
        const result = spawnSync("npm.cmd", ["run", String(args.script), "--", ...(Array.isArray(args.args) ? args.args : [])], { cwd: resolvedPath, encoding: "utf8", timeout: timeoutMs });
        return {
          success: (result.status ?? -1) === 0,
          data: { path: resolvedPath, script: args.script, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
        };
      }
    )
  );
}

class SimpleNodeTool extends DexTool {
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




