/**
 * GROUP 07 — File Writer tools.
 * Create, edit, append files within approved writable workspaces with overwrite protection.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerFileWriteTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleWriteTool(
      "dex_file_write",
      "Create or write a file within an approved writable workspace. Existing files require overwrite: true.",
      z.object({ path: z.string().min(1), content: z.string(), overwrite: z.boolean().default(false), workspace: z.string().optional() }),
      PERMISSION_WRITE,
      15000,
      "file-write", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true, workspaceName: typeof args.workspace === "string" ? args.workspace : undefined });
        const fs = require("fs");
        if (fs.existsSync(resolvedPath) && !(args.overwrite as boolean)) {
          return { success: false, error: "File already exists. Set overwrite: true to replace: " + resolvedPath };
        }
        const maxBytes = (config.files && config.files.maxWriteBytes) || 2097152;
        if (Buffer.byteLength(String(args.content), "utf8") > maxBytes) {
          return { success: false, error: "Content too large. Max " + maxBytes + " bytes." };
        }
        fs.mkdirSync(require("path").dirname(resolvedPath), { recursive: true });
        fs.writeFileSync(resolvedPath, String(args.content), "utf8");
        return { success: true, data: { path: resolvedPath, written: true, bytes: Buffer.byteLength(String(args.content), "utf8") } };
      }
    )
  );

  registry.register(
    new SimpleWriteTool(
      "dex_file_edit",
      "Replace occurrences of a search string within a file in an approved writable workspace.",
      z.object({ path: z.string().min(1), search: z.string().min(1), replace: z.string(), overwrite: z.boolean().default(false), workspace: z.string().optional() }),
      PERMISSION_WRITE,
      15000,
      "file-write", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true, workspaceName: args.workspace });
        const fs = require("fs");
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "File does not exist: " + resolvedPath };
        }
        if (!(args.overwrite as boolean)) {
          return { success: false, error: "Edit requires overwrite: true to confirm the change." };
        }
        const text = fs.readFileSync(resolvedPath, "utf8");
        const count = (text.match(new RegExp(escapeRegExp(String(args.search)), "g")) || []).length;
        if (count === 0) {
          return { success: true, data: { path: resolvedPath, replaced: 0, message: "Search string not found" } };
        }
        const updated = text.replace(new RegExp(escapeRegExp(String(args.search)), "g"), String(args.replace));
        fs.writeFileSync(resolvedPath, updated, "utf8");
        return { success: true, data: { path: resolvedPath, replaced: count } };
      }
    )
  );

  registry.register(
    new SimpleWriteTool(
      "dex_file_append",
      "Append content to a file within an approved writable workspace.",
      z.object({ path: z.string().min(1), content: z.string(), workspace: z.string().optional() }),
      PERMISSION_WRITE,
      15000,
      "file-write", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true, workspaceName: typeof args.workspace === "string" ? args.workspace : undefined });
        const fs = require("fs");
        fs.mkdirSync(require("path").dirname(resolvedPath), { recursive: true });
        fs.appendFileSync(resolvedPath, String(args.content), "utf8");
        return { success: true, data: { path: resolvedPath, appended: true, bytes: Buffer.byteLength(String(args.content), "utf8") } };
      }
    )
  );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

class SimpleWriteTool extends DexTool {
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




