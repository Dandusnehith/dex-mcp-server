/**
 * GROUP 18 — Package Inspector tools.
 * Inspect dependencies, versions, outdated packages.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerPackageInspectorTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimplePkgTool(
      "dex_package_inspect",
      "Inspect dependencies of a Node.js project from package.json within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "package", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "package.json not found: " + resolvedPath };
        }
        const content = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        const deps = content.dependencies || {};
        const devDeps = content.devDependencies || {};
        return {
          success: true,
          data: {
            path: resolvedPath,
            name: content.name,
            version: content.version,
            dependencies: Object.entries(deps).map(([name, ver]) => ({ name: name, version: String(ver), type: "dependency" })),
            devDependencies: Object.entries(devDeps).map(([name, ver]) => ({ name: name, version: String(ver), type: "devDependency" })),
            total: Object.keys(deps).length + Object.keys(devDeps).length
          }
        };
      }
    )
  );

  registry.register(
    new SimplePkgTool(
      "dex_package_outdated",
      "Check for outdated npm packages in a project within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      120000,
      "package", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const { execSync } = require("child_process");
        try {
          const out = execSync("npm.cmd outdated --json", { cwd: resolvedPath, encoding: "utf8", timeout: 120000 }).trim();
          if (!out) {
            return { success: true, data: { path: resolvedPath, outdated: [], count: 0 } };
          }
          const parsed = JSON.parse(out);
          const outdated = Object.entries(parsed as Record<string, unknown>).map(([name, info]) => {
            const entry = info as { current?: string; wanted?: string; latest?: string };
            return { name: name, current: entry.current, wanted: entry.wanted, latest: entry.latest };
          });
          return { success: true, data: { path: resolvedPath, outdated: outdated, count: outdated.length } };
        } catch (err) {
          return { success: false, error: "Unable to check outdated packages: " + (err instanceof Error ? err.message : String(err)) };
        }
      }
    )
  );

  registry.register(
    new SimplePkgTool(
      "dex_package_duplicates",
      "Identify duplicate dependency versions across dependencies and devDependencies.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "package", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "package.json not found: " + resolvedPath };
        }
        const content = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
        const deps = content.dependencies || {};
        const devDeps = content.devDependencies || {};
        const all: Record<string, string[]> = {};
        for (const [name, ver] of Object.entries(deps)) (all[String(name)] = all[String(name)] || []).push(String(ver) + " (dependency)");
        for (const [name, ver] of Object.entries(devDeps)) (all[String(name)] = all[String(name)] || []).push(String(ver) + " (devDependency)");
        const duplicates = Object.entries(all).filter(([_name, vers]) => new Set(vers).size > 1).map(([name, vers]) => ({ name: name, versions: vers }));
        return { success: true, data: { path: resolvedPath, duplicates: duplicates, count: duplicates.length } };
      }
    )
  );
}

class SimplePkgTool extends DexTool {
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







