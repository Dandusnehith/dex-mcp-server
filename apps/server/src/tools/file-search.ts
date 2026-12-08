/**
 * GROUP 08 — File Search tools.
 * Search filenames and contents with glob matching, exclusions, and pagination.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const DEFAULT_EXCLUSIONS = ["node_modules", ".git", "dist", "build", "coverage", ".cache", ".dex-work"];

function isExcluded(name: string): boolean {
  return DEFAULT_EXCLUSIONS.includes(name.toLowerCase());
}

function matchGlob(pattern: string, name: string): boolean {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  const regex = "^" + escaped + "$";
  return new RegExp(regex).test(name);
}

export function registerFileSearchTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleSearchTool(
      "dex_file_search",
      "Search for files by name pattern within an approved workspace.",
      z.object({ path: z.string().min(1), pattern: z.string().min(1), limit: z.number().int().positive().default(100) }),
      PERMISSION_READ,
      60000,
      "file-search",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const pattern = String(args.pattern);
        const limit = Math.min(Number(args.limit) || 100, 500);
        const fs = require("fs");
        const path = require("path");
        const results: Array<{ path: string; name: string }> = [];
        function walk(dir: string): void {
          if (results.length >= limit) return;
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            if (results.length >= limit) break;
            if (isExcluded(entry)) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            if (matchGlob(pattern, entry)) {
              results.push({ path: full, name: entry });
            }
            if (stat.isDirectory()) {
              walk(full);
            }
          }
        }
        walk(resolvedPath);
        return { success: true, data: { path: resolvedPath, pattern: pattern, count: results.length, files: results } };
      }
    )
  );

  registry.register(
    new SimpleSearchTool(
      "dex_file_search_content",
      "Search file contents for a text pattern within an approved workspace.",
      z.object({ path: z.string().min(1), pattern: z.string().min(1), limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      120000,
      "file-search",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const search = String(args.pattern);
        const limit = Math.min(Number(args.limit) || 50, 200);
        const fs = require("fs");
        const path = require("path");
        const results: Array<{ file: string; line: number; text: string }> = [];
        function walk(dir: string): void {
          if (results.length >= limit) return;
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            if (results.length >= limit) break;
            if (isExcluded(entry)) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) {
              walk(full);
            } else if (stat.isFile() && stat.size <= 1048576) {
              try {
                const text = fs.readFileSync(full, "utf8");
                const lines = text.split("\n");
                for (let i = 0; i < lines.length; i++) {
                  if (results.length >= limit) break;
                  if (lines[i].includes(search)) {
                    results.push({ file: full, line: i + 1, text: lines[i].trim().slice(0, 300) });
                  }
                }
              } catch {
                // skip unreadable files
              }
            }
          }
        }
        walk(resolvedPath);
        return { success: true, data: { path: resolvedPath, pattern: search, count: results.length, matches: results } };
      }
    )
  );

  registry.register(
    new SimpleSearchTool(
      "dex_file_search_code",
      "Search source code files for a pattern (source-code focused, excludes build outputs).",
      z.object({ path: z.string().min(1), pattern: z.string().min(1), limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      120000,
      "file-search",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const search = String(args.pattern);
        const limit = Math.min(Number(args.limit) || 50, 200);
        const fs = require("fs");
        const path = require("path");
        const codeExtensions = [".ts", ".js", ".tsx", ".jsx", ".py", ".cpp", ".cc", ".c", ".h", ".hpp", ".java", ".lua", ".luau", ".json", ".yaml", ".yml", ".html", ".css", ".xml", ".cs"];
        const results: Array<{ file: string; line: number; text: string }> = [];
        function walk(dir: string): void {
          if (results.length >= limit) return;
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            if (results.length >= limit) break;
            if (isExcluded(entry)) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) {
              walk(full);
            } else if (stat.isFile() && codeExtensions.includes(path.extname(entry).toLowerCase()) && stat.size <= 1048576) {
              try {
                const text = fs.readFileSync(full, "utf8");
                const lines = text.split("\n");
                for (let i = 0; i < lines.length; i++) {
                  if (results.length >= limit) break;
                  if (lines[i].includes(search)) {
                    results.push({ file: full, line: i + 1, text: lines[i].trim().slice(0, 300) });
                  }
                }
              } catch {
                // skip
              }
            }
          }
        }
        walk(resolvedPath);
        return { success: true, data: { path: resolvedPath, pattern: search, count: results.length, matches: results } };
      }
    )
  );
}

class SimpleSearchTool extends DexTool {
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







