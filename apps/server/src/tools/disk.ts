/**
 * GROUP 03 — Disk Explorer tools.
 * Approved drive inspection, directory sizes, large-file detection, free space.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerDiskTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleDiskTool(
      "dex_disk_drives",
      "List drives and their free/total capacity.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "disk",
      async () => {
        const drives: Array<{ name: string; total: number; free: number; freePercent: number }> = [];
        try {
          const { execSync } = require("child_process");
          const out = execSync("wmic logicaldisk get caption,size,freespace /format:csv", { encoding: "utf8", timeout: 10000 }).trim();
          const lines = out.split("\n").filter((l: string) => l.trim());
          for (const line of lines.slice(1)) {
            const parts = line.split(",");
            if (parts.length >= 4) {
              const caption = parts[1] ? parts[1].trim() : "";
              const size = Number(parts[2]) || 0;
              const free = Number(parts[3]) || 0;
              if (caption) {
                drives.push({ name: caption, total: size, free: free, freePercent: size > 0 ? Math.round((free / size) * 100) : 0 });
              }
            }
          }
        } catch {
          // wmic may be unavailable on newer Windows; return empty list
        }
        return { success: true, data: { drives: drives } };
      }
    )
  );

  registry.register(
    new SimpleDiskTool(
      "dex_disk_usage",
      "Report free space and capacity for a path within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      5000,
      "disk",
      async (args) => {
        const { workspace, resolvedPath } = workspaceGuard.authorize(String(args.path));
        const { execSync } = require("child_process");
        const drive = resolvedPath.slice(0, 2);
        const out = execSync("wmic logicaldisk where caption='" + drive + "' get size,freespace /format:csv", { encoding: "utf8", timeout: 10000 }).trim();
        const lines = out.split("\n").filter((l: string) => l.trim());
        let total = 0;
        let free = 0;
        for (const line of lines.slice(1)) {
          const parts = line.split(",");
          if (parts.length >= 3 && parts[1] && parts[1].trim() === drive) {
            total = Number(parts[2]) || 0;
            free = Number(parts[3]) || 0;
          }
        }
        return {
          success: true,
          data: { workspace: workspace.name, path: resolvedPath, drive: drive, totalBytes: total, freeBytes: free, usedBytes: total - free, freePercent: total > 0 ? Math.round((free / total) * 100) : 0 }
        };
      }
    )
  );

  registry.register(
    new SimpleDiskTool(
      "dex_directory_size",
      "Calculate the total size of a directory within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "disk",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        let total = 0;
        let fileCount = 0;
        function walk(dir: string): void {
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) {
              walk(full);
            } else {
              total += stat.size;
              fileCount++;
            }
          }
        }
        walk(resolvedPath);
        return { success: true, data: { path: resolvedPath, totalBytes: total, fileCount: fileCount } };
      }
    )
  );

  registry.register(
    new SimpleDiskTool(
      "dex_large_files",
      "Detect large files under a directory within an approved workspace.",
      z.object({ path: z.string().min(1), minSizeBytes: z.number().int().positive().default(1048576), limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      60000,
      "disk",
      async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const minSize = Number(args.minSizeBytes) || 1048576;
        const limit = Math.min(Number(args.limit) || 50, 200);
        const fs = require("fs");
        const path = require("path");
        const results: Array<{ path: string; size: number }> = [];
        function walk(dir: string): void {
          if (results.length >= limit) return;
          let entries: string[];
          try {
            entries = fs.readdirSync(dir);
          } catch {
            return;
          }
          for (const entry of entries) {
            if (results.length >= limit) break;
            const full = path.join(dir, entry);
            let stat: any;
            try {
              stat = fs.statSync(full);
            } catch {
              continue;
            }
            if (stat.isSymbolicLink()) continue;
            if (stat.isDirectory()) {
              walk(full);
            } else if (stat.size >= minSize) {
              results.push({ path: full, size: stat.size });
            }
          }
        }
        walk(resolvedPath);
        results.sort((a, b) => b.size - a.size);
        return { success: true, data: { path: resolvedPath, minSizeBytes: minSize, count: results.length, files: results } };
      }
    )
  );
}

class SimpleDiskTool extends DexTool {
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







