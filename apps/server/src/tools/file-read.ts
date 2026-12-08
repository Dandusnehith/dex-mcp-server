/**
 * GROUP 06 — File Reader tools.
 * Read text files within an approved workspace with pagination and binary detection.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const BINARY_HEADERS: Buffer[] = [
  Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  Buffer.from([0xff, 0xd8, 0xff]),
  Buffer.from([0x25, 0x50, 0x44, 0x46]),
  Buffer.from([0x7f, 0x45, 0x4c, 0x46]),
  Buffer.from([0x4d, 0x5a])
];

function isBinary(buffer: Buffer): boolean {
  for (const header of BINARY_HEADERS) {
    if (buffer.length >= header.length && buffer.subarray(0, header.length).equals(header)) {
      return true;
    }
  }
  const sample = buffer.subarray(0, Math.min(buffer.length, 512));
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] === 0) return true;
  }
  return false;
}

export function registerFileReadTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleReadTool(
      "dex_file_read",
      "Read a text file within an approved workspace with pagination. Detects binary files.",
      z.object({ path: z.string().min(1), page: z.number().int().positive().default(1), pageSize: z.number().int().positive().min(1).max(5000).default(200) }),
      PERMISSION_READ,
      15000,
      "file-read",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const maxBytes = (config.files && config.files.maxReadBytes) || 2097152;
        const stat = fs.statSync(resolvedPath);
        if (!stat.isFile()) {
          return { success: false, error: "Path is not a file: " + resolvedPath };
        }
        if (stat.size > maxBytes) {
          return { success: false, error: "File too large (" + stat.size + " bytes). Max " + maxBytes + " bytes." };
        }
        const buffer = fs.readFileSync(resolvedPath);
        if (isBinary(buffer)) {
          return { success: true, data: { path: resolvedPath, binary: true, size: stat.size, message: "Binary file detected; content not displayed" } };
        }
        const text = buffer.toString("utf8");
        const lines = text.split("\n");
        const page = Math.max(1, Number(args.page) || 1);
        const pageSize = Math.min(Math.max(1, Number(args.pageSize) || 200), 5000);
        const totalPages = Math.max(1, Math.ceil(lines.length / pageSize));
        const safePage = Math.min(page, totalPages);
        const start = (safePage - 1) * pageSize;
        const pageLines = lines.slice(start, start + pageSize);
        return {
          success: true,
          data: {
            path: resolvedPath,
            binary: false,
            size: stat.size,
            totalLines: lines.length,
            page: safePage,
            totalPages: totalPages,
            pageSize: pageSize,
            lines: pageLines.map((line: string, i: number) => ({ number: start + i + 1, text: line }))
          }
        };
      }
    )
  );

  registry.register(
    new SimpleReadTool(
      "dex_file_info",
      "Inspect file metadata (size, type, modified) within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "file-read",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const stat = fs.statSync(resolvedPath);
        const buffer = stat.isFile() && stat.size > 0 ? fs.readFileSync(resolvedPath) : Buffer.alloc(0);
        return {
          success: true,
          data: {
            path: resolvedPath,
            isFile: stat.isFile(),
            isDirectory: stat.isDirectory(),
            size: stat.size,
            created: stat.birthtime.toISOString(),
            modified: stat.mtime.toISOString(),
            binary: isBinary(buffer)
          }
        };
      }
    )
  );
}

class SimpleReadTool extends DexTool {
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







