/**
 * GROUP 26 — Roblox Development tools.
 * Detects Roblox Studio, analyzes Luau scripts, inspects Rojo projects.
 * Does not claim Studio access without a real connection.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerRobloxTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleRobloxTool(
      "dex_roblox_detect",
      "Detect Roblox Studio installations on this machine.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "roblox", async () => {
        const { execSync } = require("child_process");
        const fs = require("fs");
        const path = require("path");
        const candidates: Array<{ found: boolean; path?: string; version?: string }> = [];
        try {
          const resolved = execSync("where RobloxStudioBeta.exe", { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
          if (resolved) {
            candidates.push({ found: true, path: resolved, version: "unknown" });
          }
        } catch {
          // not on PATH
        }
        const versionsDir = "C:\\Users\\dandu\\AppData\\Local\\Roblox\\Versions";
        if (fs.existsSync(versionsDir)) {
          try {
            const entries = fs.readdirSync(versionsDir);
            for (const entry of entries) {
              const exe = path.join(versionsDir, entry, "RobloxStudioBeta.exe");
              if (fs.existsSync(exe) && !candidates.some((x) => x.path === exe)) {
                candidates.push({ found: true, path: exe, version: "unknown" });
              }
            }
          } catch {
            /* directory unreadable */
          }
        }
        return { success: true, data: { robloxStudio: candidates, studioBridge: false, note: "No authenticated Studio bridge is configured; filesystem detection only." } };
      }
    )
  );

  registry.register(
    new SimpleRobloxTool(
      "dex_roblox_analyze_luau",
      "Analyze a Luau script for common issues (untyped variables, implicit any, loose equality).",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "roblox", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "File not found: " + resolvedPath };
        }
        const text = fs.readFileSync(resolvedPath, "utf8");
        const lines = text.split("\n");
        const issues: Array<{ line: number; text: string; kind: string }> = [];
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (/\bany\b/.test(line)) issues.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "implicit-any" });
          if (/==\b/.test(line) && !/===/.test(line)) issues.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "loose-equality" });
          if (/while\s+true\s*do/.test(line)) issues.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "infinite-loop" });
        }
        return { success: true, data: { path: resolvedPath, lines: lines.length, issues: issues, issueCount: issues.length } };
      }
    )
  );

  registry.register(
    new SimpleRobloxTool(
      "dex_roblox_inspect_project",
      "Inspect a Roblox project directory for Rojo configuration and project structure.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "roblox", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const rojo = fs.existsSync(path.join(resolvedPath, "default.project.json")) || fs.existsSync(path.join(resolvedPath, "project.json"));
        const entries = fs.readdirSync(resolvedPath);
        const srcDirs = entries.filter((e: any) => fs.statSync(path.join(resolvedPath, e)).isDirectory());
        let scriptCount = 0;
        function countScripts(dir: string): void {
          let kids: string[];
          try { kids = fs.readdirSync(dir); } catch { return; }
          for (const k of kids) {
            const full = path.join(dir, k);
            let st: any;
            try { st = fs.statSync(full); } catch { continue; }
            if (st.isDirectory()) { countScripts(full); continue; }
            if (k.endsWith(".lua") || k.endsWith(".luau")) scriptCount++;
          }
        }
        countScripts(resolvedPath);
        return { success: true, data: { path: resolvedPath, rojoProject: rojo, sourceDirectories: srcDirs, luauScriptCount: scriptCount } };
      }
    )
  );
}

class SimpleRobloxTool extends DexTool {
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







