/**
 * GROUP 20 — Task Manager tools.
 * Create, list, update, complete tasks stored in SQLite.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";

export function registerTaskTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleTaskTool(
      "dex_task_create",
      "Create a task for a project.",
      z.object({ projectId: z.string().min(1), title: z.string().min(1), description: z.string().default(""), priority: z.enum(["low", "medium", "high", "critical"]).default("medium") }),
      PERMISSION_WRITE,
      5000,
      "tasks", async (args) => {
        const id = require("crypto").randomUUID();
        const now = new Date().toISOString();
        db.getConnection().prepare("INSERT OR IGNORE INTO projects (id, name, description, path, created_at, updated_at, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)").run(args.projectId, args.projectId, "", "", now, now, "{}");
        db.getConnection().prepare("INSERT INTO tasks (id, project_id, title, description, status, priority, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id, args.projectId, args.title, args.description, "todo", args.priority, "", now, now);
        return { success: true, data: { id: id, projectId: args.projectId, title: args.title, status: "todo", priority: args.priority } };
      }
    )
  );

  registry.register(
    new SimpleTaskTool(
      "dex_task_list",
      "List tasks, optionally filtered by project and status.",
      z.object({ projectId: z.string().optional(), status: z.string().optional() }),
      PERMISSION_READ,
      5000,
      "tasks", async (args) => {
        let sql = "SELECT * FROM tasks";
        const params: unknown[] = [];
        const clauses: string[] = [];
        if (args.projectId) { clauses.push("project_id = ?"); params.push(args.projectId); }
        if (args.status) { clauses.push("status = ?"); params.push(args.status); }
        if (clauses.length) sql += " WHERE " + clauses.join(" AND ");
        sql += " ORDER BY created_at DESC";
        const rows = db.getConnection().prepare(sql).all(...params) as any[];
        return { success: true, data: { tasks: rows.map((r) => ({ id: r.id, projectId: r.project_id, title: r.title, description: r.description, status: r.status, priority: r.priority, createdAt: r.created_at, updatedAt: r.updated_at })), count: rows.length } };
      }
    )
  );

  registry.register(
    new SimpleTaskTool(
      "dex_task_update",
      "Update a task's title, description, or priority.",
      z.object({ id: z.string().min(1), title: z.string().optional(), description: z.string().optional(), priority: z.enum(["low", "medium", "high", "critical"]).optional() }),
      PERMISSION_WRITE,
      5000,
      "tasks", async (args) => {
        const row = db.getConnection().prepare("SELECT id FROM tasks WHERE id = ?").get(String(args.id)) as any;
        if (!row) return { success: false, error: "Task not found" };
        const fields: string[] = [];
        const params: unknown[] = [];
        if (args.title !== undefined) { fields.push("title = ?"); params.push(args.title); }
        if (args.description !== undefined) { fields.push("description = ?"); params.push(args.description); }
        if (args.priority !== undefined) { fields.push("priority = ?"); params.push(args.priority); }
        fields.push("updated_at = ?");
        params.push(new Date().toISOString());
        params.push(args.id);
        db.getConnection().prepare("UPDATE tasks SET " + fields.join(", ") + " WHERE id = ?").run(...params);
        return { success: true, data: { id: args.id, updated: true } };
      }
    )
  );

  registry.register(
    new SimpleTaskTool(
      "dex_task_complete",
      "Mark a task complete.",
      z.object({ id: z.string().min(1) }),
      PERMISSION_WRITE,
      5000,
      "tasks", async (args) => {
        const row = db.getConnection().prepare("SELECT id FROM tasks WHERE id = ?").get(String(args.id)) as any;
        if (!row) return { success: false, error: "Task not found" };
        db.getConnection().prepare("UPDATE tasks SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?").run(new Date().toISOString(), new Date().toISOString(), args.id);
        return { success: true, data: { id: args.id, status: "completed" } };
      }
    )
  );

  registry.register(
    new SimpleTaskTool(
      "dex_task_filter",
      "Filter tasks by status or priority.",
      z.object({ status: z.string().optional(), priority: z.string().optional() }),
      PERMISSION_READ,
      5000,
      "tasks", async (args) => {
        let sql = "SELECT * FROM tasks";
        const params: unknown[] = [];
        const clauses: string[] = [];
        if (args.status) { clauses.push("status = ?"); params.push(args.status); }
        if (args.priority) { clauses.push("priority = ?"); params.push(args.priority); }
        if (clauses.length) sql += " WHERE " + clauses.join(" AND ");
        sql += " ORDER BY created_at DESC";
        const rows = db.getConnection().prepare(sql).all(...params) as any[];
        return { success: true, data: { tasks: rows.map((r) => ({ id: r.id, projectId: r.project_id, title: r.title, status: r.status, priority: r.priority })), count: rows.length } };
      }
    )
  );
}

class SimpleTaskTool extends DexTool {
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







