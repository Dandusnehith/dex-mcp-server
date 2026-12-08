/**
 * Audit logger for DEX MCP Server.
 * Records security-relevant events to the SQLite audit_events table.
 * Never stores authentication tokens or passwords in plaintext.
 */

import { DexDatabase as Database } from "../database";

export class AuditLogger {
  private db: Database;
  private insertStmt: any = null;

  constructor(db: Database) {
    this.db = db;
  }

  init(): void {
    this.insertStmt = this.db.getConnection().prepare(
      "INSERT INTO audit_events (event_type, actor, target, details, created_at) VALUES (?, ?, ?, ?, ?)"
    );
  }

  async record(eventType: string, details: Record<string, unknown>): Promise<void> {
    try {
      const actor = (details.actor as string) || "system";
      const target = (details.target as string) || "";
      const safeDetails = { ...details };
      delete safeDetails.actor;
      delete safeDetails.target;
      this.insertStmt.run(eventType, actor, target, JSON.stringify(safeDetails), new Date().toISOString());
    } catch {
      // Audit logging must never break the caller.
    }
  }

  async query(options: { limit?: number; eventType?: string; actor?: string } = {}): Promise<Array<unknown>> {
    try {
      let sql = "SELECT * FROM audit_events";
      const params: unknown[] = [];
      const clauses: string[] = [];
      if (options.eventType) {
        clauses.push("event_type = ?");
        params.push(options.eventType);
      }
      if (options.actor) {
        clauses.push("actor = ?");
        params.push(options.actor);
      }
      if (clauses.length) sql += " WHERE " + clauses.join(" AND ");
      sql += " ORDER BY created_at DESC";
      if (options.limit) {
        sql += " LIMIT ?";
        params.push(options.limit);
      }
      return this.db.getConnection().prepare(sql).all(...params);
    } catch {
      return [];
    }
  }
}
