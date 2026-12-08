/**
 * GROUP 04 — Environment Intelligence tools.
 * Detects development runtimes and tools on the Windows machine.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerEnvironmentTools(server: any, registry: any, config: any, deps: any): void {
  const checks: Array<{ id: string; names: string[] }> = [
    { id: "node", names: ["node", "node.exe"] },
    { id: "npm", names: ["npm", "npm.cmd"] },
    { id: "python", names: ["python", "python.exe", "py", "py.exe"] },
    { id: "pip", names: ["pip", "pip.exe", "pip3", "pip3.exe"] },
    { id: "git", names: ["git", "git.exe"] },
    { id: "cmake", names: ["cmake", "cmake.exe"] },
    { id: "java", names: ["java", "java.exe", "javac", "javac.exe"] },
    { id: "gradle", names: ["gradle", "gradle.bat"] },
    { id: "rustc", names: ["rustc", "rustc.exe"] },
    { id: "cargo", names: ["cargo", "cargo.exe"] },
    { id: "blender", names: ["blender", "blender.exe", "blender-launcher.exe"] },
    { id: "devenv", names: ["devenv", "devenv.exe"] }
  ];

  registry.register(
    new SimpleEnvTool(
      "dex_environment_detect",
      "Detect installed development tools and runtimes on this Windows machine.",
      z.object({}),
      PERMISSION_READ,
      20000,
      "environment",
      async () => {
        const { execSync } = require("child_process");
        const results: Record<string, any> = {};

        for (const check of checks) {
          let found = false;
          let pathResolved: string | undefined;
          let version: string | undefined;
          let errMsg: string | undefined;
          for (const name of check.names) {
            try {
              const resolved = execSync("where " + name, { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
              if (resolved) {
                found = true;
                pathResolved = resolved;
                break;
              }
            } catch {
              // try next name
            }
          }
          if (found && pathResolved) {
            try {
              const quote = String.fromCharCode(34);
              const out = execSync(quote + pathResolved + quote + " --version", { encoding: "utf8", timeout: 6000 }).trim();
              version = out ? out.split("\n")[0] : "unknown";
            } catch (err) {
              errMsg = err instanceof Error ? err.message : String(err);
            }
          }
          results[check.id] = { found: found, path: pathResolved, version: version, error: errMsg };
        }

        results["visualstudio"] = {
          found: results["devenv"].found,
          path: results["devenv"].path,
          version: results["devenv"].version,
          note: "Visual Studio detected via devenv.exe on PATH"
        };

        return { success: true, data: { tools: results } };
      }
    )
  );

  registry.register(
    new SimpleEnvTool(
      "dex_environment_tool_version",
      "Report the version of a specific detected tool by name.",
      z.object({ tool: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "environment",
      async (args) => {
        const tool = String(args.tool);
        const { execSync } = require("child_process");
        try {
          const out = execSync(tool + " --version", { encoding: "utf8", timeout: 8000 }).trim();
          return { success: true, data: { tool: tool, version: out.split("\n")[0] } };
        } catch (err) {
          return { success: false, error: "Unable to get version for " + tool + ": " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );
}

class SimpleEnvTool extends DexTool {
  declare readonly name: string;
  declare readonly description: string;
  declare readonly inputSchema: z.ZodTypeAny;
  declare readonly permission: string;
  declare readonly timeoutMs: number;
  declare readonly category: string;
  declare readonly destructive: boolean;
  declare readonly requiresApproval: boolean;
  private readonly runFn: (args: any) => Promise<{ success: boolean; data?: unknown; error?: string }>;

  constructor(
    name: string,
    description: string,
    schema: z.ZodTypeAny,
    permission: string,
    timeoutMs: number,
    category: string,
    runFn: (args: any) => Promise<{ success: boolean; data?: unknown; error?: string }>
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
      return await this.runFn(args);
    } catch (err) {
      return this.fail(err instanceof Error ? err.message : String(err));
    }
  }
}




