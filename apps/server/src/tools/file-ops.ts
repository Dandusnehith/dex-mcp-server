/**
 * GROUP 10 — File Operations tools.
 * Copy, move, rename, compare files. Deletion goes through the approval system.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerFileOpsTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleOpsTool(
      "dex_file_copy",
      "Copy a file within approved workspaces.",
      z.object({ source: z.string().min(1), destination: z.string().min(1), overwrite: z.boolean().default(false) }),
      PERMISSION_WRITE,
      30000,
      "file-ops", async (args) => {
        const src = workspaceGuard.authorize(String(args.source));
        const dst = workspaceGuard.authorize(String(args.destination), { requireWrite: true });
        const fs = require("fs");
        if (!fs.existsSync(src.resolvedPath)) {
          return { success: false, error: "Source file does not exist: " + src.resolvedPath };
        }
        if (fs.existsSync(dst.resolvedPath) && !args.overwrite) {
          return { success: false, error: "Destination already exists: " + dst.resolvedPath };
        }
        fs.copyFileSync(src.resolvedPath, dst.resolvedPath);
        return { success: true, data: { source: src.resolvedPath, destination: dst.resolvedPath, copied: true } };
      }
    )
  );

  registry.register(
    new SimpleOpsTool(
      "dex_file_move",
      "Move a file within approved workspaces.",
      z.object({ source: z.string().min(1), destination: z.string().min(1), overwrite: z.boolean().default(false) }),
      PERMISSION_WRITE,
      30000,
      "file-ops", async (args) => {
        const src = workspaceGuard.authorize(String(args.source), { requireWrite: true });
        const dst = workspaceGuard.authorize(String(args.destination), { requireWrite: true });
        const fs = require("fs");
        if (!fs.existsSync(src.resolvedPath)) {
          return { success: false, error: "Source file does not exist: " + src.resolvedPath };
        }
        if (fs.existsSync(dst.resolvedPath) && !args.overwrite) {
          return { success: false, error: "Destination already exists: " + dst.resolvedPath };
        }
        fs.mkdirSync(require("path").dirname(dst.resolvedPath), { recursive: true });
        fs.renameSync(src.resolvedPath, dst.resolvedPath);
        return { success: true, data: { source: src.resolvedPath, destination: dst.resolvedPath, moved: true } };
      }
    )
  );

  registry.register(
    new SimpleOpsTool(
      "dex_file_rename",
      "Rename a file within an approved workspace.",
      z.object({ source: z.string().min(1), newName: z.string().min(1) }),
      PERMISSION_WRITE,
      30000,
      "file-ops", async (args) => {
        const src = workspaceGuard.authorize(String(args.source), { requireWrite: true });
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(src.resolvedPath)) {
          return { success: false, error: "Source file does not exist: " + src.resolvedPath };
        }
        const destination = path.join(path.dirname(src.resolvedPath), String(args.newName));
        if (fs.existsSync(destination)) {
          return { success: false, error: "Destination already exists: " + destination };
        }
        fs.renameSync(src.resolvedPath, destination);
        return { success: true, data: { source: src.resolvedPath, destination: destination, renamed: true } };
      }
    )
  );

  registry.register(
    new SimpleOpsTool(
      "dex_file_compare",
      "Compare the contents of two files within approved workspaces.",
      z.object({ source: z.string().min(1), other: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "file-ops", async (args) => {
        const a = workspaceGuard.authorize(String(args.source));
        const b = workspaceGuard.authorize(String(args.other));
        const fs = require("fs");
        if (!fs.existsSync(a.resolvedPath) || !fs.existsSync(b.resolvedPath)) {
          return { success: false, error: "One or both files do not exist" };
        }
        const contentA = fs.readFileSync(a.resolvedPath, "utf8");
        const contentB = fs.readFileSync(b.resolvedPath, "utf8");
        const identical = contentA === contentB;
        return {
          success: true,
          data: { fileA: a.resolvedPath, fileB: b.resolvedPath, identical: identical, sizeA: contentA.length, sizeB: contentB.length }
        };
      }
    )
  );

  registry.register(
    new SimpleOpsTool(
      "dex_file_delete",
      "Delete a file. Requires human approval via the approval system; this tool only creates the pending request.",
      z.object({ path: z.string().min(1), reason: z.string().min(1) }),
      PERMISSION_WRITE,
      30000,
      "file-ops", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "File does not exist: " + resolvedPath };
        }
        const approval = deps.approvalEngine.createApproval(
          "file.delete",
          { path: resolvedPath, reason: String(args.reason), operation: "delete" },
          (config.approvals && config.approvals.ttlMs) || 3600000
        );
        return {
          success: true,
          data: { pendingApprovalId: approval.id, status: approval.status, message: "Delete requires human approval. Approve via the dashboard Approval Center." }
        };
      }
    )
  );
}

class SimpleOpsTool extends DexTool {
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




