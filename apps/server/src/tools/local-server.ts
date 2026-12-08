/**
 * GROUP 29 — Local Server Manager tools.
 * Start approved development servers, track PIDs, inspect ports, health, stop DEX-managed servers.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_EXECUTE, PERMISSION_PROCESS_CONTROL } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

interface TrackedServer {
  id: string;
  name: string;
  command: string;
  args: string[];
  cwd: string;
  pid: number | null;
  startedAt: string | null;
  stoppedAt: string | null;
  status: "running" | "stopped" | "error";
  exitCode: number | null;
}

const trackedServers: Map<string, TrackedServer> = new Map();

export function registerLocalServerTools(server: any, registry: any, config: any, deps: any): void {
  const db = deps.db;

  registry.register(
    new SimpleServerTool(
      "dex_local_server_start",
      "Start an approved development server (npm dev script or command) and track its process. Requires EXECUTE approval.",
      z.object({ name: z.string().min(1), command: z.string().min(1), args: z.array(z.string()).default([]), cwd: z.string().min(1), timeoutMs: z.number().int().positive().default(30000) }),
      PERMISSION_EXECUTE,
      600000,
      "local-server", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.cwd));
        if (trackedServers.has(String(args.name))) {
          return { success: false, error: "A server with name " + args.name + " is already tracked" };
        }
        const { spawn } = require("child_process");
        const parts = String(args.command).split(/\s+/);
        const proc = spawn(parts[0], [...parts.slice(1), ...(Array.isArray(args.args) ? args.args : [])], { cwd: resolvedPath, shell: false, env: process.env });
        const id = require("crypto").randomUUID();
        const now = new Date().toISOString();
        const entry: TrackedServer = { id: id, name: String(args.name), command: args.command, args: [...parts.slice(1), ...(Array.isArray(args.args) ? args.args : [])], cwd: resolvedPath, pid: proc.pid ?? null, startedAt: now, stoppedAt: null, status: "running", exitCode: null };
        trackedServers.set(id, entry);
        try {
          db.getConnection().prepare("INSERT OR REPLACE INTO managed_processes (id, name, command, arguments, working_directory, pid, status, started_at, stopped_at, exit_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id, entry.name, entry.command, JSON.stringify(entry.args), entry.cwd, entry.pid, entry.status, entry.startedAt, null, null);
        } catch {
          /* db best effort */
        }
        proc.on("close", (code: number | null) => {
          entry.status = "stopped";
          entry.exitCode = code ?? null;
          entry.stoppedAt = new Date().toISOString();
        });
        return { success: true, data: { id: id, name: entry.name, pid: entry.pid, cwd: resolvedPath, status: "running" } };
      }
    )
  );

  registry.register(
    new SimpleServerTool(
      "dex_local_server_stop",
      "Stop a DEX-tracked local server by name or id. Requires PROCESS_CONTROL.",
      z.object({ name: z.string().optional(), id: z.string().optional() }),
      PERMISSION_PROCESS_CONTROL,
      15000,
      "local-server", async (args) => {
        let target: TrackedServer | undefined;
        if (args.id) target = trackedServers.get(String(args.id));
        else if (args.name) {
          for (const e of trackedServers.values()) {
            if (e.name === args.name) { target = e; break; }
          }
        }
        if (!target) return { success: false, error: "No tracked server found" };
        if (target.pid) {
          try { require("child_process").execSync("taskkill /PID " + target.pid + " /F", { encoding: "utf8", timeout: 10000 }); } catch { /* best effort */ }
        }
        target.status = "stopped";
        target.stoppedAt = new Date().toISOString();
        try {
          db.getConnection().prepare("UPDATE managed_processes SET status = 'stopped', stopped_at = ?, exit_code = -1 WHERE id = ?").run(target.stoppedAt, target.id);
        } catch { /* best effort */ }
        return { success: true, data: { id: target.id, name: target.name, stopped: true } };
      }
    )
  );

  registry.register(
    new SimpleServerTool(
      "dex_local_server_status",
      "List DEX-tracked local servers and their status.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "local-server", async () => {
        const list: Array<{ id: string; name: string; command: string; cwd: string; pid: number | null; status: string; startedAt: string | null }> = [];
        for (const e of trackedServers.values()) {
          list.push({ id: e.id, name: e.name, command: e.command, cwd: e.cwd, pid: e.pid, status: e.status, startedAt: e.startedAt });
        }
        return { success: true, data: { servers: list, count: list.length } };
      }
    )
  );
}

class SimpleServerTool extends DexTool {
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







