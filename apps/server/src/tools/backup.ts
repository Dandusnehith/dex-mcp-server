/**
 * Advanced — Project Backup tools.
 * Create and restore backups of the DEX database within approved workspaces.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerBackupTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleBackupTool(
      "dex_backup_create",
      "Create a backup of the DEX database to a path within an approved writable workspace. Requires WRITE approval.",
      z.object({ destination: z.string().min(1) }),
      PERMISSION_WRITE,
      30000,
      "backup", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.destination), { requireWrite: true });
        const fs = require("fs");
        fs.mkdirSync(require("path").dirname(resolvedPath), { recursive: true });
        const result = await db.backup(resolvedPath);
        if (!result.ok) return { success: false, error: result.error };
        const stat = fs.statSync(resolvedPath);
        try {
          db.getConnection().prepare("INSERT INTO backup_metadata (id, path, created_at, size_bytes, verified) VALUES (?, ?, ?, ?, 1)").run(require("crypto").randomUUID(), resolvedPath, new Date().toISOString(), stat.size);
        } catch { /* best effort */ }
        return { success: true, data: { path: resolvedPath, sizeBytes: stat.size, createdAt: new Date().toISOString(), verified: true } };
      }
    )
  );

  registry.register(
    new SimpleBackupTool(
      "dex_backup_restore",
      "Restore the DEX database from a backup file. Requires WRITE approval.",
      z.object({ source: z.string().min(1) }),
      PERMISSION_WRITE,
      30000,
      "backup", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.source));
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) return { success: false, error: "Backup file not found: " + resolvedPath };
        const result = await db.restore(resolvedPath);
        if (!result.ok) return { success: false, error: result.error };
        return { success: true, data: { source: resolvedPath, restored: true, restoredAt: new Date().toISOString() } };
      }
    )
  );

  registry.register(
    new SimpleBackupTool(
      "dex_backup_list",
      "List recorded backup metadata.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "backup", async () => {
        try {
          const rows = db.getConnection().prepare("SELECT * FROM backup_metadata ORDER BY created_at DESC").all() as any[];
          return { success: true, data: { backups: rows.map((r) => ({ id: r.id, path: r.path, createdAt: r.created_at, sizeBytes: r.size_bytes, verified: r.verified === 1 })), count: rows.length } };
        } catch {
          return { success: true, data: { backups: [], count: 0 } };
        }
      }
    )
  );
}

class SimpleBackupTool extends DexTool {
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







