import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { DexDatabase } from "../apps/server/src/database";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

describe("DexDatabase", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: DexDatabase;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dex-db-test-"));
    dbPath = path.join(tmpDir, "dex-mcp.db");
    db = new DexDatabase(dbPath);
    await db.initialize();
  });

  afterEach(async () => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("initializes and runs migrations", () => {
    const conn = db.getConnection();
    const tables = conn.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as any[];
    const names = tables.map((t) => t.name);
    expect(names).toContain("projects");
    expect(names).toContain("tasks");
    expect(names).toContain("schema_migrations");
  });

  it("integrity check passes", () => {
    expect(db.integrityCheck().ok).toBe(true);
  });

  it("CRUD on projects", () => {
    const conn = db.getConnection();
    const id = "proj-1";
    const now = new Date().toISOString();
    conn.prepare("INSERT INTO projects (id,name,description,path,created_at,updated_at,metadata) VALUES (?,?,?,?,?,?,?)")
      .run(id, "Test Project", "desc", "/tmp/proj", now, now, "{}");
    const row = conn.prepare("SELECT * FROM projects WHERE id=?").get(id) as any;
    expect(row.name).toBe("Test Project");
    expect(row.path).toBe("/tmp/proj");
  });

  it("backup and restore", async () => {
    const backupPath = path.join(tmpDir, "backup.db");
    const before = await db.backup(backupPath);
    expect(before.ok).toBe(true);
    expect(fs.existsSync(backupPath)).toBe(true);
    const stat = fs.statSync(backupPath);
    expect(stat.size).toBeGreaterThan(0);
    // Restore into a fresh db
    const db2 = new DexDatabase(path.join(tmpDir, "restored.db"));
    await db2.initialize();
    const r = await db2.restore(backupPath);
    expect(r.ok).toBe(true);
    db2.close();
  });
});
