/**
 * GROUP 15 — Code Analyzer tools.
 * Source inspection, common error detection, project structure analysis.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerCodeAnalyzerTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleCodeTool(
      "dex_code_inspect",
      "Inspect a source file and report basic metrics and common issues (TODO/FIXME markers, console.log, very long lines).",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "code-analyzer", async (args) => {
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
          if (/(TODO|FIXME|HACK|XXX)/i.test(line)) issues.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "marker" });
          if (/\bconsole\.log\b/.test(line)) issues.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "console-log" });
          if (line.length > 200) issues.push({ line: i + 1, text: "line too long (" + line.length + " chars)", kind: "long-line" });
        }
        return {
          success: true,
          data: {
            path: resolvedPath,
            lines: lines.length,
            characters: text.length,
            issues: issues,
            issueCount: issues.length
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCodeTool(
      "dex_code_project_structure",
      "Analyze the structure of a project directory within an approved workspace.",
      z.object({ path: z.string().min(1), maxDepth: z.number().int().positive().default(3) }),
      PERMISSION_READ,
      30000,
      "code-analyzer", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        const maxDepth = Math.min(Number(args.maxDepth) || 3, 10);
        const tree: Array<{ name: string; type: string; depth: number; path: string }> = [];
        function walk(dir: string, depth: number): void {
          if (depth > maxDepth) return;
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries.sort()) {
            if (["node_modules", ".git", "dist", "build", "coverage", ".cache", ".dex-work"].includes(entry.toLowerCase())) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            tree.push({ name: entry, type: stat.isDirectory() ? "directory" : "file", depth: depth, path: full });
            if (stat.isDirectory()) walk(full, depth + 1);
          }
        }
        walk(resolvedPath, 0);
        return { success: true, data: { path: resolvedPath, maxDepth: maxDepth, entries: tree, entryCount: tree.length } };
      }
    )
  );

  registry.register(
    new SimpleCodeTool(
      "dex_code_detect_errors",
      "Scan a text file for common markers (TODO/FIXME/HACK) and long lines.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      15000,
      "code-analyzer", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "File not found: " + resolvedPath };
        }
        const text = fs.readFileSync(resolvedPath, "utf8");
        const lines = text.split("\n");
        const findings: Array<{ line: number; text: string; kind: string }> = [];
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (/\bTODO\b|\bFIXME\b|\bHACK\b/i.test(line)) findings.push({ line: i + 1, text: line.trim().slice(0, 200), kind: "task-marker" });
          if (line.length > 160) findings.push({ line: i + 1, text: "Long line (" + line.length + " characters)", kind: "style" });
        }
        return { success: true, data: { path: resolvedPath, lines: lines.length, findings: findings, findingCount: findings.length } };
      }
    )
  );
}

class SimpleCodeTool extends DexTool {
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







