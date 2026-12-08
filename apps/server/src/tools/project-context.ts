/**
 * Advanced — Project Context tool.
 * Optional project indexing engine: file metadata indexing with exclusion rules.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerProjectContextTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleContextTool(
      "dex_project_index",
      "Index a project's file metadata into the DEX database for faster retrieval (exclusion rules applied).",
      z.object({ projectId: z.string().min(1), path: z.string().min(1) }),
      PERMISSION_READ,
      120000,
      "project-context", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const exclusions = ["node_modules", ".git", "dist", "build", "coverage", ".cache", ".dex-work"];
        let fileCount = 0;
        function walk(dir: string): void {
          let entries: string[];
          try { entries = fs.readdirSync(dir); } catch { return; }
          for (const entry of entries) {
            if (exclusions.includes(entry.toLowerCase())) continue;
            const full = path.join(dir, entry);
            let stat: any;
            try { stat = fs.statSync(full); } catch { continue; }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) { walk(full); continue; }
            fileCount++;
          }
        }
        walk(resolvedPath);
        const id = require("crypto").randomUUID();
        const now = new Date().toISOString();
        db.getConnection().prepare("INSERT OR IGNORE INTO projects (id, name, description, path, created_at, updated_at, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)").run(args.projectId, args.projectId, "Indexed: " + resolvedPath, resolvedPath, now, now, "{}");
        db.getConnection().prepare("INSERT INTO project_memory (id, project_id, key, value, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, args.projectId, "index:" + args.projectId, JSON.stringify({ fileCount: fileCount, indexedAt: now, root: resolvedPath }), "index", now, now);
        return { success: true, data: { projectId: args.projectId, root: resolvedPath, fileCount: fileCount, indexedAt: now } };
      }
    )
  );

  registry.register(
    new SimpleContextTool(
      "dex_project_context",
      "Retrieve indexed project context (metadata only; does not return file contents).",
      z.object({ projectId: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "project-context", async (args) => {
        const row = db.getConnection().prepare("SELECT * FROM project_memory WHERE project_id = ? AND type = 'index' ORDER BY updated_at DESC LIMIT 1").get(String(args.projectId)) as any;
        if (!row) return { success: false, error: "No index found for project: " + args.projectId };
        const value = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
        return { success: true, data: { projectId: args.projectId, index: value } };
      }
    )
  );
}

class SimpleContextTool extends DexTool {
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







