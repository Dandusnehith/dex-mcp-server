/**
 * Workspace access guard.
 * Implements workspace allowlisting, directory traversal prevention, symlink
 * and Windows junction escape protection. Never relies on string-prefix
 * comparison alone; uses realpath/resolved path checks before every operation.
 */

import * as fs from "fs";
import * as path from "path";
import { error } from "../logger";
import { EXCLUDED_PATH_NAMES } from "@dex/shared";

export interface Workspace {
  name: string;
  resolvedPath: string;
  read: boolean;
  write: boolean;
}

export class WorkspaceAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceAccessError";
  }
}

export class WorkspaceGuard {
  private workspaces: Map<string, Workspace> = new Map();

  configure(allowed: { name: string; path: string; read?: boolean; write?: boolean }[]): void {
    this.workspaces.clear();
    for (const ws of allowed) {
      let resolved: string;
      try {
        resolved = fs.realpathSync(ws.path);
      } catch {
        resolved = path.resolve(ws.path);
      }
      this.workspaces.set(ws.name.toLowerCase(), {
        name: ws.name,
        resolvedPath: resolved,
        read: ws.read ?? true,
        write: ws.write ?? false
      });
    }
  }

  hasWorkspace(name: string): boolean {
    return this.workspaces.has(name.toLowerCase());
  }

  getWorkspace(name: string): Workspace | undefined {
    return this.workspaces.get(name.toLowerCase());
  }

  listWorkspaces(): Workspace[] {
    return Array.from(this.workspaces.values());
  }

  authorize(targetPath: string, options: { requireWrite?: boolean; workspaceName?: string } = {}): { workspace: Workspace; resolvedPath: string } {
    const { requireWrite = false, workspaceName } = options;

    if (!targetPath || typeof targetPath !== "string") {
      throw new WorkspaceAccessError("Invalid path: path must be a non-empty string");
    }
    if (targetPath.includes("\0")) {
      throw new WorkspaceAccessError("Invalid path: null byte detected");
    }
    if (targetPath.includes("..")) {
      throw new WorkspaceAccessError("Invalid path: '..' segments are not allowed");
    }

    const candidates: Workspace[] = [];
    if (workspaceName) {
      const ws = this.workspaces.get(workspaceName.toLowerCase());
      if (!ws) {
        throw new WorkspaceAccessError("Unknown workspace: " + workspaceName);
      }
      candidates.push(ws);
    } else {
      candidates.push(...Array.from(this.workspaces.values()));
    }

    if (candidates.length === 0) {
      throw new WorkspaceAccessError("No workspaces configured");
    }

    let resolved: string;
    try {
      if (fs.existsSync(targetPath)) {
        resolved = fs.realpathSync(targetPath);
      } else {
        const parent = path.dirname(targetPath);
        let parentResolved: string;
        if (fs.existsSync(parent)) {
          parentResolved = fs.realpathSync(parent);
        } else {
          throw new WorkspaceAccessError("Parent directory does not exist: " + parent);
        }
        resolved = path.resolve(parentResolved, path.basename(targetPath));
      }
    } catch (err) {
      if (err instanceof WorkspaceAccessError) throw err;
      throw new WorkspaceAccessError("Unable to resolve path: " + (err as Error).message);
    }

    this.verifyNoEscape(resolved);

    let matched: Workspace | null = null;
    for (const ws of candidates) {
      const root = ws.resolvedPath.endsWith(path.sep) ? ws.resolvedPath : ws.resolvedPath + path.sep;
      const candidate = resolved.endsWith(path.sep) ? resolved : resolved + path.sep;
      if (candidate === root || candidate.startsWith(root)) {
        matched = ws;
        break;
      }
    }

    if (!matched) {
      error("Workspace access denied", { path: targetPath, resolved });
      throw new WorkspaceAccessError("Path is outside approved workspaces: " + targetPath);
    }

    if (requireWrite && !matched.write) {
      throw new WorkspaceAccessError("Write access not granted for workspace: " + matched.name);
    }
    if (!requireWrite && !matched.read) {
      throw new WorkspaceAccessError("Read access not granted for workspace: " + matched.name);
    }

    return { workspace: matched, resolvedPath: resolved };
  }

  private verifyNoEscape(resolvedPath: string): void {
    const roots = Array.from(this.workspaces.values()).map((w) => w.resolvedPath.toLowerCase());
    let dir = resolvedPath;
    const visited = new Set<string>();
    while (dir && !visited.has(dir)) {
      visited.add(dir);
      try {
        const stat = fs.lstatSync(dir);
        if (stat.isSymbolicLink()) {
          const target = fs.readlinkSync(dir);
          const targetResolved = path.resolve(dir, target);
          const lower = targetResolved.toLowerCase();
          const inside = roots.some((r) => lower === r || lower.startsWith(r + path.sep));
          if (!inside) {
            throw new WorkspaceAccessError("Symlink/junction escape detected at " + dir + " -> " + target);
          }
        }
      } catch (err) {
        if (err instanceof WorkspaceAccessError) throw err;
        break;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  isExcluded(name: string): boolean {
    return EXCLUDED_PATH_NAMES.includes(name.toLowerCase());
  }
}

export const workspaceGuard = new WorkspaceGuard();
