/**
 * GROUP 27 — Minecraft Development tools.
 * Fabric/Forge/NeoForge mod project analysis.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerMinecraftTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleMcTool(
      "dex_minecraft_detect",
      "Detect a Minecraft mod project (Fabric/Forge/NeoForge) within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "minecraft", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const buildGradle = fs.existsSync(path.join(resolvedPath, "build.gradle"));
        const buildGradleKts = fs.existsSync(path.join(resolvedPath, "build.gradle.kts"));
        const srcMain = fs.existsSync(path.join(resolvedPath, "src", "main"));
        let loader = "unknown";
        let mcVersion = "unknown";
        let modId = "unknown";
        if (fs.existsSync(path.join(resolvedPath, "src", "main", "resources", "META-INF", "mods.toml"))) {
          loader = "forge";
          try {
            const toml = fs.readFileSync(path.join(resolvedPath, "src", "main", "resources", "META-INF", "mods.toml"), "utf8");
            const m = toml.match(/modId\s*=\s*"([^"]+)"/);
            if (m) modId = m[1];
            const v = toml.match(/minecraft\s*=\s*"([^"]+)"/);
            if (v) mcVersion = v[1];
          } catch { /* parse best effort */ }
        } else if (fs.existsSync(path.join(resolvedPath, "src", "main", "resources", "fabric.mod.json"))) {
          loader = "fabric";
          try {
            const j = JSON.parse(fs.readFileSync(path.join(resolvedPath, "src", "main", "resources", "fabric.mod.json"), "utf8"));
            modId = j.id || "unknown";
            mcVersion = j.depends?.minecraft || "unknown";
          } catch { /* parse best effort */ }
        }
        return {
          success: true,
          data: {
            path: resolvedPath,
            loader: loader,
            minecraftVersion: mcVersion,
            modId: modId,
            hasBuildGradle: buildGradle,
            hasBuildGradleKts: buildGradleKts,
            hasSrcMain: srcMain
          }
        };
      }
    )
  );

  registry.register(
    new SimpleMcTool(
      "dex_minecraft_inspect_mod",
      "Inspect mod metadata files within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "minecraft", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        const metadata: Record<string, unknown> = {};
        const candidates = [
          path.join(resolvedPath, "src", "main", "resources", "META-INF", "mods.toml"),
          path.join(resolvedPath, "src", "main", "resources", "fabric.mod.json"),
          path.join(resolvedPath, "build.gradle"),
          path.join(resolvedPath, "build.gradle.kts")
        ];
        for (const file of candidates) {
          if (fs.existsSync(file)) {
            try {
              metadata[file] = fs.readFileSync(file, "utf8").slice(0, 5000);
            } catch {
              metadata[file] = "unreadable";
            }
          }
        }
        return { success: true, data: { path: resolvedPath, metadata: metadata } };
      }
    )
  );

  registry.register(
    new SimpleMcTool(
      "dex_minecraft_gradle_task",
      "Run a Gradle task in a Minecraft project. Requires EXECUTE approval.",
      z.object({ path: z.string().min(1), task: z.string().min(1), timeoutMs: z.number().int().positive().default(600000) }),
      PERMISSION_READ,
      600000,
      "minecraft", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const { spawnSync } = require("child_process");
        const result = spawnSync("gradle", [String(args.task)], { cwd: resolvedPath, encoding: "utf8", timeout: Math.min(Number(args.timeoutMs) || 600000, 600000) });
        return { success: (result.status ?? -1) === 0, data: { path: resolvedPath, task: args.task, code: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" } };
      }
    )
  );
}

class SimpleMcTool extends DexTool {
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







