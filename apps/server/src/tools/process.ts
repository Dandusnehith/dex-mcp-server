/**
 * GROUP 02 — Process Manager tools.
 * List, search, inspect, and stop processes. Stopping unrelated processes requires approval.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_PROCESS_CONTROL } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

interface TrackedProcess {
  id: string;
  name: string;
  command: string;
  pid: number;
  startedAt: string;
  status: "running" | "stopped";
}

const dexTrackedProcesses: Map<string, TrackedProcess> = new Map();

function parseTasklist(csv: string): Array<{ name: string; pid: number; session: string; mem: string }> {
  const lines = csv.split("\n").filter((l) => l.trim());
  const out: Array<{ name: string; pid: number; session: string; mem: string }> = [];
  for (const line of lines) {
    const parts: string[] = [];
    let current = "";
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        }
      } else if (ch === ",") {
        parts.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    parts.push(current);
    if (parts.length >= 2) {
      out.push({ name: parts[0].replace(/"/g, ""), pid: Number(parts[1]) || 0, session: parts[2] || "", mem: parts[4] || "" });
    }
  }
  return out;
}

export function registerProcessTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleProcTool(
      "dex_process_list",
      "List running processes on the machine.",
      z.object({ limit: z.number().int().positive().default(200) }),
      PERMISSION_READ,
      15000,
      "process", async (args) => {
        const { execSync } = require("child_process");
        const limit = Math.min(Number(args.limit) || 200, 1000);
        let out = "";
        try {
          out = execSync("tasklist /FO CSV /NH", { encoding: "utf8", timeout: 15000 }).trim();
        } catch (err) {
          return { success: false, error: "Unable to list processes: " + (err instanceof Error ? err.message : String(err)) };
        }
        const processes = parseTasklist(out).slice(0, limit);
        return { success: true, data: { count: processes.length, processes: processes } };
      }
    )
  );

  registry.register(
    new SimpleProcTool(
      "dex_process_search",
      "Search running processes by name substring.",
      z.object({ query: z.string().min(1), limit: z.number().int().positive().default(50) }),
      PERMISSION_READ,
      15000,
      "process", async (args) => {
        const { execSync } = require("child_process");
        const query = String(args.query).toLowerCase();
        const limit = Math.min(Number(args.limit) || 50, 200);
        let out = "";
        try {
          out = execSync("tasklist /FO CSV /NH", { encoding: "utf8", timeout: 15000 }).trim();
        } catch (err) {
          return { success: false, error: "Unable to list processes: " + (err instanceof Error ? err.message : String(err)) };
        }
        const matches = parseTasklist(out).filter((p) => p.name.toLowerCase().includes(query)).slice(0, limit);
        return { success: true, data: { query: query, count: matches.length, processes: matches } };
      }
    )
  );

  registry.register(
    new SimpleProcTool(
      "dex_process_inspect",
      "Inspect a specific process by PID.",
      z.object({ pid: z.number().int().positive() }),
      PERMISSION_READ,
      10000,
      "process", async (args) => {
        const pid = Number(args.pid);
        const { execSync } = require("child_process");
        let out = "";
        try {
          out = execSync("wmic process where ProcessId=" + pid + " get ProcessId,Name,CommandLine,CreationDate /FORMAT:CSV", { encoding: "utf8", timeout: 10000 }).trim();
        } catch (err) {
          return { success: false, error: "Unable to inspect process " + pid + ": " + (err instanceof Error ? err.message : String(err)) };
        }
        const lines = out.split("\n").filter((l) => l.trim());
        if (lines.length < 2) {
          return { success: false, error: "Process not found: " + pid };
        }
        const parts = lines[1].split(",");
        return {
          success: true,
          data: { pid: pid, name: parts[1] || "", commandLine: parts[2] || "", creationDate: parts[3] || "", tracked: dexTrackedProcesses.has(pid.toString()) }
        };
      }
    )
  );

  registry.register(
    new SimpleProcTool(
      "dex_process_stop",
      "Stop a process created and tracked by DEX. Stopping unrelated processes requires human approval.",
      z.object({ pid: z.number().int().positive(), reason: z.string().optional() }),
      PERMISSION_PROCESS_CONTROL,
      15000,
      "process", async (args) => {
        const pid = Number(args.pid);
        const tracked = dexTrackedProcesses.get(pid.toString());
        if (!tracked) {
          const approval = deps.approvalEngine.createApproval(
            "process.stop",
            { pid: pid, reason: String(args.reason || "unspecified"), operation: "process.stop" },
            (config.approvals && config.approvals.ttlMs) || 3600000
          );
          return {
            success: true,
            data: { pendingApprovalId: approval.id, status: approval.status, message: "Process is not DEX-tracked. Human approval required to terminate." }
          };
        }
        try {
          require("child_process").execSync("taskkill /PID " + pid + " /F", { encoding: "utf8", timeout: 10000 });
          dexTrackedProcesses.delete(pid.toString());
          tracked.status = "stopped";
          return { success: true, data: { pid: pid, stopped: true } };
        } catch (err) {
          return { success: false, error: err instanceof Error ? err.message : String(err) };
        }
      }
    )
  );
}

class SimpleProcTool extends DexTool {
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

export { dexTrackedProcesses, TrackedProcess };




