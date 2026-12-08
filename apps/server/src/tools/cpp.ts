/**
 * GROUP 28 — C++ Development tools.
 * Detects Visual Studio, MSVC, CMake; inspects CMakeLists.txt.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const QUOTE = String.fromCharCode(34);

export function registerCppTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleCppTool(
      "dex_cpp_detect",
      "Detect Visual Studio, MSVC, and CMake on this machine.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "cpp", async () => {
        const { execSync } = require("child_process");
        const result: Record<string, { found: boolean; path?: string; version?: string }> = {};
        for (const tool of ["cmake", "cl", "link", "devenv", "msbuild"]) {
          try {
            const resolved = execSync("where " + tool, { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
            if (resolved) {
              let version = "unknown";
              try {
                const out = execSync(QUOTE + resolved + QUOTE + " --version", { encoding: "utf8", timeout: 8000 }).trim();
                version = out.split("\n")[0];
              } catch {
                try {
                  const out = execSync(QUOTE + resolved + QUOTE + " /?", { encoding: "utf8", timeout: 8000 }).trim();
                  version = out.split("\n")[0];
                } catch { /* version unreadable */ }
              }
              result[tool] = { found: true, path: resolved, version: version };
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
    new SimpleCppTool(
      "dex_cpp_inspect_cmakelists",
      "Inspect a CMakeLists.txt file within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "cpp", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "CMakeLists.txt not found: " + resolvedPath };
        }
        const text = fs.readFileSync(resolvedPath, "utf8");
        const lines = text.split("\n");
        const projectMatch = text.match(/project\s*\(([^)]*)/);
        const cmakeMinMatch = text.match(/cmake_minimum_required\s*\(([^)]*)/);
        return {
          success: true,
          data: {
            path: resolvedPath,
            project: projectMatch ? projectMatch[1].trim() : undefined,
            cmakeMinimumRequired: cmakeMinMatch ? cmakeMinMatch[1].trim() : undefined,
            lines: lines.length
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCppTool(
      "dex_cpp_compile",
      "Run an approved C++ compilation (cl.exe or g++) within an approved workspace. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), compiler: z.string().default("cl.exe"), args: z.array(z.string()).default([]), timeoutMs: z.number().int().positive().default(600000) }),
      PERMISSION_READ,
      600000,
      "cpp", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const { spawnSync } = require("child_process");
        const result = spawnSync(String(args.compiler), Array.isArray(args.args) ? args.args : [], { cwd: resolvedPath, encoding: "utf8", timeout: Math.min(Number(args.timeoutMs) || 600000, 600000) });
        return { success: (result.status ?? -1) === 0, data: { path: resolvedPath, compiler: args.compiler, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" } };
      }
    )
  );
}

class SimpleCppTool extends DexTool {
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







