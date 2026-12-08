/**
 * GROUP 09 — Folder Manager tools.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerFolderTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleFolderTool(
      "dex_folder_create",
      "Create a folder within an approved writable workspace.",
      z.object({ path: z.string().min(1), workspace: z.string().optional() }),
      PERMISSION_WRITE,
      5000,
      "folder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true, workspaceName: typeof args.workspace === "string" ? args.workspace : undefined });
        const fs = require("fs");
        fs.mkdirSync(resolvedPath, { recursive: true });
        return { success: true, data: { path: resolvedPath, created: true } };
      }
    )
  );

  registry.register(
    new SimpleFolderTool(
      "dex_folder_list",
      "List the contents of a directory within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "folder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        const entries = fs.readdirSync(resolvedPath, { withFileTypes: true });
        const items = entries.map((e: any) => ({
          name: e.name,
          type: e.isDirectory() ? "directory" : e.isSymbolicLink() ? "symlink" : "file",
          path: path.join(resolvedPath, e.name)
        }));
        return { success: true, data: { path: resolvedPath, items: items } };
      }
    )
  );

  registry.register(
    new SimpleFolderTool(
      "dex_folder_inspect",
      "Report directory metadata (path, entry count, sizes) within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      10000,
      "folder", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const stat = fs.statSync(resolvedPath);
        const entries = fs.readdirSync(resolvedPath);
        let dirCount = 0;
        let fileCount = 0;
        for (const entry of entries) {
          try {
            const s = fs.statSync(require("path").join(resolvedPath, entry));
            if (s.isDirectory()) dirCount++; else fileCount++;
          } catch {
            // ignore
          }
        }
        return {
          success: true,
          data: { path: resolvedPath, isDirectory: stat.isDirectory(), size: stat.size, modified: stat.mtime.toISOString(), entryCount: entries.length, directoryCount: dirCount, fileCount: fileCount }
        };
      }
    )
  );
}

class SimpleFolderTool extends DexTool {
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




