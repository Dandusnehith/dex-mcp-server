/**
 * GROUP 16 — Project Builder tools.
 * Detect and execute approved build processes for Node.js, TypeScript, Python, CMake, C++, Java, Gradle.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_EXECUTE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

function detectBuildSystem(dir: string): { type: string; command?: string; configFiles: string[] } {
  const fs = require("fs");
  const files = new Set(fs.readdirSync(dir).filter((f: string) => !["node_modules", ".git"].includes(f)));
  const config: string[] = [];
  if (files.has("package.json")) config.push("package.json");
  if (files.has("tsconfig.json")) config.push("tsconfig.json");
  if (files.has("CMakeLists.txt")) config.push("CMakeLists.txt");
  if (files.has("setup.py")) config.push("setup.py");
  if (files.has("pyproject.toml")) config.push("pyproject.toml");
  if (files.has("pom.xml")) config.push("pom.xml");
  if (files.has("build.gradle")) config.push("build.gradle");
  if (files.has("settings.gradle")) config.push("settings.gradle");
  if (files.has("Makefile")) config.push("Makefile");
  if (files.has("build.gradle.kts")) config.push("build.gradle.kts");

  let type = "unknown";
  let command: string | undefined;
  if (files.has("package.json")) { type = "node"; command = "npm.cmd run build"; }
  else if (files.has("CMakeLists.txt")) { type = "cmake"; command = "cmake --build build"; }
  else if (files.has("pom.xml")) { type = "java-maven"; command = "mvn package"; }
  else if (files.has("build.gradle") || files.has("build.gradle.kts")) { type = "java-gradle"; command = "gradle build"; }
  else if (files.has("setup.py") || files.has("pyproject.toml")) { type = "python"; command = "python setup.py build"; }
  else if (files.has("Makefile")) { type = "make"; command = "make"; }
  return { type, command, configFiles: config };
}

export function registerBuilderTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleBuilderTool(
      "dex_builder_detect",
      "Detect the build system of a project within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "builder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const info = detectBuildSystem(resolvedPath);
        return { success: true, data: { path: resolvedPath, ...info } };
      }
    )
  );

  registry.register(
    new SimpleBuilderTool(
      "dex_builder_run",
      "Run an approved build command within an approved workspace. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), command: z.string().min(1), args: z.array(z.string()).default([]), timeoutMs: z.number().int().positive().default(600000) }),
      PERMISSION_EXECUTE,
      600000,
      "builder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const timeoutMs = Math.min(Number(args.timeoutMs) || 600000, (config.execution && config.execution.maxTimeoutMs) || 600000);
        const { spawnSync } = require("child_process");
        const parts = String(args.command).split(/\s+/);
        const bin = parts[0];
        const binArgs = [...parts.slice(1), ...(Array.isArray(args.args) ? args.args : [])];
        const result = spawnSync(bin, binArgs, { cwd: resolvedPath, encoding: "utf8", timeout: timeoutMs });
        return {
          success: (result.status ?? -1) === 0,
          data: { path: resolvedPath, command: args.command, args: binArgs, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
        };
      }
    )
  );

  registry.register(
    new SimpleBuilderTool(
      "dex_builder_tsc",
      "Run TypeScript compiler (tsc) type-check within an approved workspace.",
      z.object({ path: z.string().min(1), noEmit: z.boolean().default(true) }),
      PERMISSION_EXECUTE,
      600000,
      "builder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const { spawnSync } = require("child_process");
        const tscArgs = ["tsc"];
        if (args.noEmit) tscArgs.push("--noEmit");
        const result = spawnSync("npx.cmd", tscArgs, { cwd: resolvedPath, encoding: "utf8", timeout: 600000 });
        return {
          success: (result.status ?? -1) === 0,
          data: { path: resolvedPath, command: "tsc", code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" }
        };
      }
    )
  );
}

class SimpleBuilderTool extends DexTool {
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







