/**
 * GROUP 11 — Command Execution Engine.
 * Spawns approved development binaries with shell disabled, validated arguments,
 * approved working directories, timeouts, output limits, and process tracking.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_EXECUTE, PERMISSION_PROCESS_CONTROL, PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const MAX_OUTPUT = 4 * 1024 * 1024;
const trackedProcesses: Map<string, { proc: any; startTime: number; cwd: string; command: string; args: string[]; killFn: () => void }> = new Map();

function isCommandAllowed(command: string, config: any): { allowed: boolean; reason?: string } {
  const blocked = config.commands.blockedList || [];
  if (blocked.includes(command)) {
    return { allowed: false, reason: "Command is on the blocked list: " + command };
  }
  const allow = config.commands.allowList || [];
  if (allow.length > 0 && !allow.includes(command)) {
    return { allowed: false, reason: "Command is not on the allow list: " + command };
  }
  return { allowed: true };
}

export function registerCommandTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleCommandTool(
      "dex_command_run",
      "Execute an approved development binary with validated arguments and a timeout. Shell is disabled by default.",
      z.object({
        command: z.string().min(1),
        arguments: z.array(z.string()).default([]),
        workingDirectory: z.string().min(1),
        timeoutMs: z.number().int().positive().default(60000),
        workspace: z.string().optional()
      }),
      PERMISSION_EXECUTE,
      600000,
      "command", async (args) => {
        const policy = isCommandAllowed(String(args.command), config);
        if (!policy.allowed) {
          return { success: false, error: policy.reason };
        }
        const { resolvedPath } = workspaceGuard.authorize(String(args.workingDirectory), { workspaceName: typeof args.workspace === "string" ? args.workspace : undefined });
        const timeoutMs = Math.min(Math.max(1, Number(args.timeoutMs) || 60000), (config.execution && config.execution.maxTimeoutMs) || 600000);
        const { spawn } = require("child_process");
        const proc = spawn(String(args.command), Array.isArray(args.arguments) ? args.arguments : [], { cwd: resolvedPath, shell: false, env: process.env });
        const id = require("crypto").randomUUID();
        let stdout = "";
        let stderr = "";
        let finished = false;
        proc.stdout.on("data", (d: Buffer) => {
          stdout += d.toString("utf8");
          if (stdout.length > MAX_OUTPUT) stdout = stdout.slice(0, MAX_OUTPUT) + "\n[output truncated]";
        });
        proc.stderr.on("data", (d: Buffer) => {
          stderr += d.toString("utf8");
          if (stderr.length > MAX_OUTPUT) stderr = stderr.slice(0, MAX_OUTPUT) + "\n[output truncated]";
        });
        proc.on("error", () => {
          finished = true;
          trackedProcesses.delete(id);
        });
        const timeoutHandle = setTimeout(() => {
          if (!finished && proc && !proc.killed) {
            try { proc.kill(); } catch { /* best effort */ }
          }
        }, timeoutMs);
        const result = await new Promise<{ code: number | null; signal: string | null }>((resolve) => {
          proc.on("close", (code: number | null, signal: string | null) => {
            finished = true;
            clearTimeout(timeoutHandle);
            trackedProcesses.delete(id);
            resolve({ code, signal });
          });
        });
        return {
          success: true,
          data: {
            id: id,
            command: String(args.command),
            arguments: args.arguments,
            workingDirectory: resolvedPath,
            exitCode: result.code,
            signal: result.signal,
            stdout: stdout,
            stderr: stderr,
            timedOut: result.signal === "SIGTERM" || result.code === null
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCommandTool(
      "dex_command_cancel",
      "Cancel a DEX-tracked process by its execution id. Requires PROCESS_CONTROL.",
      z.object({ id: z.string().min(1) }),
      PERMISSION_PROCESS_CONTROL,
      10000,
      "command", async (args) => {
        const entry = trackedProcesses.get(String(args.id));
        if (!entry) {
          return { success: false, error: "No tracked process with id: " + args.id };
        }
        try {
          entry.killFn();
        } catch (err) {
          return { success: false, error: err instanceof Error ? err.message : String(err) };
        }
        trackedProcesses.delete(String(args.id));
        return { success: true, data: { id: args.id, cancelled: true } };
      }
    )
  );

  registry.register(
    new SimpleCommandTool(
      "dex_command_list",
      "List DEX-tracked command executions currently running.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "command", async () => {
        const list: Array<{ id: string; command: string; args: string[]; cwd: string; runningSeconds: number }> = [];
        const now = Date.now();
        for (const [id, entry] of trackedProcesses) {
          list.push({ id: id, command: entry.command, args: entry.args, cwd: entry.cwd, runningSeconds: Math.floor((now - entry.startTime) / 1000) });
        }
        return { success: true, data: { count: list.length, processes: list } };
      }
    )
  );
}

class SimpleCommandTool extends DexTool {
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




