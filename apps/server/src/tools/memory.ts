/**
 * GROUP 19 — Project Memory tools.
 * Persistent project-specific memory stored in SQLite, separated by project.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerMemoryTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  function ensureProject(projectId: string): void {
    db.getConnection().prepare("INSERT OR IGNORE INTO projects (id, name, description, path, created_at, updated_at, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)").run(projectId, projectId, "", "", new Date().toISOString(), new Date().toISOString(), "{}");
  }

  registry.register(
    new SimpleMemTool(
      "dex_memory_create",
      "Create a project memory record (note, decision, workaround, bug, etc.). Requires WRITE approval.",
      z.object({ projectId: z.string().min(1), key: z.string().min(1), value: z.string(), type: z.string().default("note") }),
      PERMISSION_WRITE,
      5000,
      "memory", async (args) => {
        ensureProject(String(args.projectId));
        const id = require("crypto").randomUUID();
        const now = new Date().toISOString();
        db.getConnection().prepare("INSERT INTO project_memory (id, project_id, key, value, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, String(args.projectId), String(args.key), String(args.value), String(args.type), now, now);
        return { success: true, data: { id: id, projectId: args.projectId, key: args.key, created: true } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_read",
      "Read a project memory record by key.",
      z.object({ projectId: z.string().min(1), key: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "memory", async (args) => {
        const row = db.getConnection().prepare("SELECT * FROM project_memory WHERE project_id = ? AND key = ?").get(String(args.projectId), String(args.key)) as any;
        if (!row) return { success: false, error: "Memory record not found" };
        return { success: true, data: { id: row.id, key: row.key, value: row.value, type: row.type, createdAt: row.created_at, updatedAt: row.updated_at } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_update",
      "Update a project memory record. Requires WRITE approval.",
      z.object({ projectId: z.string().min(1), key: z.string().min(1), value: z.string(), type: z.string().optional() }),
      PERMISSION_WRITE,
      5000,
      "memory", async (args) => {
        const row = db.getConnection().prepare("SELECT id FROM project_memory WHERE project_id = ? AND key = ?").get(String(args.projectId), String(args.key)) as any;
        if (!row) return { success: false, error: "Memory record not found" };
        const now = new Date().toISOString();
        db.getConnection().prepare("UPDATE project_memory SET value = ?, type = ?, updated_at = ? WHERE id = ?").run(String(args.value), args.type !== undefined ? String(args.type) : row.type, now, row.id);
        return { success: true, data: { projectId: args.projectId, key: args.key, updated: true } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_search",
      "Search project memory records by keyword.",
      z.object({ projectId: z.string().optional(), keyword: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "memory", async (args) => {
        const keyword = "%" + String(args.keyword) + "%";
        let rows: any[];
        if (args.projectId) {
          rows = db.getConnection().prepare("SELECT * FROM project_memory WHERE project_id = ? AND (key LIKE ? OR value LIKE ?) ORDER BY updated_at DESC").all(String(args.projectId), keyword, keyword) as any[];
        } else {
          rows = db.getConnection().prepare("SELECT * FROM project_memory WHERE key LIKE ? OR value LIKE ? ORDER BY updated_at DESC").all(keyword, keyword) as any[];
        }
        return { success: true, data: { records: rows.map((r) => ({ id: r.id, projectId: r.project_id, key: r.key, value: r.value, type: r.type, updatedAt: r.updated_at })), count: rows.length } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_list",
      "List all memory records for a project.",
      z.object({ projectId: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "memory", async (args) => {
        const rows = db.getConnection().prepare("SELECT * FROM project_memory WHERE project_id = ? ORDER BY updated_at DESC").all(String(args.projectId)) as any[];
        return { success: true, data: { projectId: args.projectId, records: rows.map((r) => ({ id: r.id, key: r.key, value: r.value, type: r.type, updatedAt: r.updated_at })), count: rows.length } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_delete",
      "Delete a project memory record. Requires WRITE approval.",
      z.object({ projectId: z.string().min(1), key: z.string().min(1) }),
      PERMISSION_WRITE,
      5000,
      "memory", async (args) => {
        const row = db.getConnection().prepare("SELECT id FROM project_memory WHERE project_id = ? AND key = ?").get(String(args.projectId), String(args.key)) as any;
        if (!row) return { success: false, error: "Memory record not found" };
        db.getConnection().prepare("DELETE FROM project_memory WHERE id = ?").run(row.id);
        return { success: true, data: { projectId: args.projectId, key: args.key, deleted: true } };
      }
    )
  );

  registry.register(
    new SimpleMemTool(
      "dex_memory_export",
      "Export all memory records for a project as JSON.",
      z.object({ projectId: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "memory", async (args) => {
        const rows = db.getConnection().prepare("SELECT * FROM project_memory WHERE project_id = ? ORDER BY updated_at DESC").all(String(args.projectId)) as any[];
        return { success: true, data: { projectId: args.projectId, exportedAt: new Date().toISOString(), records: rows.map((r) => ({ key: r.key, value: r.value, type: r.type, createdAt: r.created_at, updatedAt: r.updated_at })) } };
      }
    )
  );
}

class SimpleMemTool extends DexTool {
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







