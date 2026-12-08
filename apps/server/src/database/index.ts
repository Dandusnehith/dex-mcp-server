/**
 * DEX SQLite database module.
 * SQLite with better-sqlite3 driver, schema migrations, prepared statements,
 * transactions, integrity checks, backup/restore, and safe shutdown.
 */

import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { info, error } from "../logger";
import { getDbDir, getDbPath } from "../config";

export type SqlDatabase = Database.Database;

export class DexDatabase {
  private db: SqlDatabase | null = null;
  private readonly dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath ?? getDbPath();
  }

  getConnection(): SqlDatabase {
    if (!this.db) {
      throw new Error("Database is not initialized");
    }
    return this.db;
  }

  isOpen(): boolean {
    return this.db !== null;
  }

  async initialize(): Promise<void> {
    const dir = getDbDir();
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(this.dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("synchronous = NORMAL");

    this.runMigrations();
    info("Database initialized at " + this.dbPath);
  }

  private runMigrations(): void {
    const conn = this.getConnection();
    conn.prepare(
      "CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, applied_at TEXT NOT NULL)"
    ).run();

    const migrations = [
      {
        name: "001_initial_schema",
        sql: [
          "CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT, path TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, metadata TEXT)",
          "CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, description TEXT, status TEXT NOT NULL DEFAULT 'todo', priority TEXT NOT NULL DEFAULT 'medium', notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, due_at TEXT, completed_at TEXT)",
          "CREATE TABLE IF NOT EXISTS project_memory (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT, type TEXT NOT NULL DEFAULT 'note', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS activity_logs (id TEXT PRIMARY KEY, project_id TEXT, action TEXT NOT NULL, details TEXT, created_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS execution_history (id TEXT PRIMARY KEY, tool_name TEXT NOT NULL, arguments TEXT, success INTEGER NOT NULL, error TEXT, started_at TEXT NOT NULL, finished_at TEXT, duration_ms INTEGER)",
          "CREATE TABLE IF NOT EXISTS build_history (id TEXT PRIMARY KEY, project_id TEXT, command TEXT, status TEXT NOT NULL, output TEXT, started_at TEXT NOT NULL, finished_at TEXT)",
          "CREATE TABLE IF NOT EXISTS test_history (id TEXT PRIMARY KEY, project_id TEXT, framework TEXT, file TEXT, status TEXT NOT NULL, duration_ms INTEGER, output TEXT, ran_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS managed_processes (id TEXT PRIMARY KEY, name TEXT NOT NULL, command TEXT NOT NULL, arguments TEXT, working_directory TEXT, pid INTEGER, status TEXT NOT NULL, started_at TEXT, stopped_at TEXT, exit_code INTEGER)",
          "CREATE TABLE IF NOT EXISTS integrations (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, state TEXT NOT NULL, details TEXT, capabilities TEXT, error TEXT, updated_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS pending_approvals (id TEXT PRIMARY KEY, operation TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT)",
          "CREATE TABLE IF NOT EXISTS audit_events (id TEXT PRIMARY KEY, event_type TEXT NOT NULL, actor TEXT NOT NULL, target TEXT NOT NULL, details TEXT, created_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS configuration_metadata (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL)",
          "CREATE TABLE IF NOT EXISTS backup_metadata (id TEXT PRIMARY KEY, path TEXT NOT NULL, created_at TEXT NOT NULL, size_bytes INTEGER, verified INTEGER NOT NULL DEFAULT 0)"
        ]
      }
    ];

    for (const migration of migrations) {
      const already = conn.prepare("SELECT 1 FROM schema_migrations WHERE name = ?").get(migration.name);
      if (already) continue;
      const tx = conn.transaction(() => {
        for (const stmt of migration.sql) {
          conn.prepare(stmt).run();
        }
        conn.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)").run(migration.name, new Date().toISOString());
      });
      tx();
      info("Migration applied: " + migration.name);
    }
  }

  integrityCheck(): { ok: boolean; error?: string } {
    try {
      const result = this.getConnection().prepare("PRAGMA integrity_check").get() as { integrity_check: string };
      return { ok: result.integrity_check === "ok" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async backup(backupPath: string): Promise<{ ok: boolean; error?: string }> {
    try {
      await this.getConnection().backup(backupPath);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async restore(backupPath: string): Promise<{ ok: boolean; error?: string }> {
    try {
      this.close();
      const backup = new Database(backupPath);
      await backup.backup(this.dbPath);
      backup.close();
      this.db = new Database(this.dbPath);
      this.db.pragma("journal_mode = WAL");
      this.db.pragma("foreign_keys = ON");
      this.db.pragma("synchronous = NORMAL");
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  close(): void {
    if (this.db) {
      try {
        this.db.close();
      } catch {
        /* best effort */
      }
      this.db = null;
    }
  }
}

export const database = new DexDatabase();
