import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { workspaceGuard, WorkspaceAccessError } from "../apps/server/src/security/workspace-guard";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

describe("WorkspaceGuard", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dex-test-"));
    fs.mkdirSync(path.join(tmpDir, "approved"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "outside"), { recursive: true });
    workspaceGuard.configure([
      { name: "approved", path: path.join(tmpDir, "approved"), read: true, write: true },
      { name: "outside", path: path.join(tmpDir, "outside"), read: false, write: false }
    ]);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("authorizes a path inside an approved workspace", () => {
    const target = path.join(tmpDir, "approved", "file.txt");
    fs.writeFileSync(target, "hello");
    const result = workspaceGuard.authorize(target);
    expect(result.workspace.name).toBe("approved");
    expect(result.resolvedPath).toBe(target);
  });

  it("rejects a path outside all workspaces", () => {
    const target = path.join(tmpDir, "outside", "file.txt");
    fs.writeFileSync(target, "hello");
    expect(() => workspaceGuard.authorize(target)).toThrow(WorkspaceAccessError);
  });

  it("rejects path traversal with '..'", () => {
    expect(() => workspaceGuard.authorize(path.join(tmpDir, "approved", "..", "outside", "file.txt")))
      .toThrow(WorkspaceAccessError);
  });

  it("rejects null byte", () => {
    expect(() => workspaceGuard.authorize(path.join(tmpDir, "approved", "file.txt\0")))
      .toThrow(WorkspaceAccessError);
  });

  it("requires write permission for write operations", () => {
    const target = path.join(tmpDir, "outside", "file.txt");
    fs.writeFileSync(target, "hello");
    expect(() => workspaceGuard.authorize(target, { requireWrite: true }))
      .toThrow(WorkspaceAccessError);
  });

  it("lists configured workspaces", () => {
    const ws = workspaceGuard.listWorkspaces();
    expect(ws.length).toBeGreaterThanOrEqual(1);
    expect(ws.some((w) => w.name === "approved")).toBe(true);
  });
});
