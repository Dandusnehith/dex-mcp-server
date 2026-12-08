/**
 * Approval engine for DEX MCP Server.
 * Human approval mechanism for dangerous operations. The AI cannot approve
 * its own dangerous operations; approvals are bound to exact operation
 * details and recorded immutably.
 */

import { DexDatabase as Database } from "../database";
import { AuditLogger } from "./audit-logger";
import {
  APPROVAL_PENDING,
  APPROVAL_APPROVED,
  APPROVAL_REJECTED,
  APPROVAL_EXPIRED
} from "@dex/shared";

export interface PendingApproval {
  id: string;
  operation: string;
  details: Record<string, unknown>;
  status: string;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
}

export class ApprovalEngine {
  private db: Database;
  private audit: AuditLogger;
  private insertStmt: any = null;
  private updateStmt: any = null;
  private getStmt: any = null;

  constructor(db: Database, audit: AuditLogger) {
    this.db = db;
    this.audit = audit;
  }

  init(): void {
    this.insertStmt = this.db.getConnection().prepare(
      "INSERT INTO pending_approvals (id, operation, details, status, created_at, expires_at, decided_at, decided_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    this.updateStmt = this.db.getConnection().prepare(
      "UPDATE pending_approvals SET status = ?, decided_at = ?, decided_by = ? WHERE id = ? AND status = ?"
    );
    this.getStmt = this.db.getConnection().prepare("SELECT * FROM pending_approvals WHERE id = ?");
  }

  createApproval(operation: string, details: Record<string, unknown>, ttlMs: number): PendingApproval {
    const id = require("crypto").randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs);
    const record: PendingApproval = {
      id: id,
      operation: operation,
      details: details,
      status: APPROVAL_PENDING,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      decidedAt: null,
      decidedBy: null
    };
    this.insertStmt.run(
      id,
      operation,
      JSON.stringify(details),
      APPROVAL_PENDING,
      record.createdAt,
      record.expiresAt,
      null,
      null
    );
    this.audit.record("approval.created", { id: id, operation: operation, details: details }).catch(() => {});
    return record;
  }

  getApproval(id: string): PendingApproval | null {
    const row = this.getStmt.get(id) as any;
    if (!row) return null;
    return this.rowToApproval(row);
  }

  listPending(): PendingApproval[] {
    try {
      const rows = this.db
        .getConnection()
        .prepare("SELECT * FROM pending_approvals WHERE status = ? AND expires_at > ? ORDER BY created_at ASC")
        .all(APPROVAL_PENDING, new Date().toISOString()) as any[];
      return rows.map((r) => this.rowToApproval(r));
    } catch {
      return [];
    }
  }

  approve(id: string, decidedBy: string): { success: boolean; approval?: PendingApproval; error?: string } {
    return this.decide(id, APPROVAL_APPROVED, decidedBy);
  }

  reject(id: string, decidedBy: string): { success: boolean; approval?: PendingApproval; error?: string } {
    return this.decide(id, APPROVAL_REJECTED, decidedBy);
  }

  expire(id: string): { success: boolean; error?: string } {
    try {
      const row = this.getStmt.get(id) as any;
      if (!row) return { success: false, error: "Approval not found: " + id };
      if (row.status !== APPROVAL_PENDING) return { success: false, error: "Approval already " + row.status };
      this.updateStmt.run(APPROVAL_EXPIRED, new Date().toISOString(), "system", id, APPROVAL_PENDING);
      this.audit.record("approval.expired", { id: id }).catch(() => {});
      return { success: true };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  private decide(id: string, status: string, decidedBy: string): { success: boolean; approval?: PendingApproval; error?: string } {
    try {
      const row = this.getStmt.get(id) as any;
      if (!row) return { success: false, error: "Approval not found: " + id };
      if (row.status !== APPROVAL_PENDING) return { success: false, error: "Approval already " + row.status };
      const now = new Date().toISOString();
      const result = this.updateStmt.run(status, now, decidedBy, id, APPROVAL_PENDING);
      if (result.changes === 0) return { success: false, error: "Approval could not be updated" };
      const updated = this.getApproval(id);
      this.audit.record("approval.decided", { id: id, status: status, decidedBy: decidedBy }).catch(() => {});
      return { success: true, approval: updated ?? undefined };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  private rowToApproval(row: any): PendingApproval {
    return {
      id: row.id,
      operation: row.operation,
      details: typeof row.details === "string" ? JSON.parse(row.details) : row.details,
      status: row.status,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      decidedAt: row.decided_at,
      decidedBy: row.decided_by
    };
  }
}
