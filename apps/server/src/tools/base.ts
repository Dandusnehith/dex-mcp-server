/**
 * Base class for DEX tools.
 * Every tool must declare: unique name, description, zod input schema,
 * permission classification, timeout, error handling, and logging.
 */

import { z } from "zod";
import { error, debug } from "../logger";
import { AuditLogger } from "../security/audit-logger";
import { ToolDefinition } from "./registry";

export interface ToolContext {
  auditLogger: AuditLogger | null;
  [key: string]: unknown;
}

export abstract class DexTool {
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly inputSchema: z.ZodTypeAny;
  abstract readonly permission: string;
  abstract readonly timeoutMs: number;
  abstract readonly category: string;
  abstract readonly destructive: boolean;
  abstract readonly requiresApproval: boolean;

  protected readonly ctx: ToolContext;

  constructor(ctx: ToolContext) {
    this.ctx = ctx;
  }

  toDefinition(): ToolDefinition {
    const tool = this;
    return {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      permission: tool.permission,
      timeoutMs: tool.timeoutMs,
      category: tool.category,
      destructive: tool.destructive,
      requiresApproval: tool.requiresApproval,
      execute: async (args: Record<string, unknown>) => {
        const start = Date.now();
        const audit = tool.ctx.auditLogger;
        if (audit) {
          await audit.record("tool.start", { tool: tool.name, args }).catch(() => {});
        }
        try {
          const result = await tool.run(args);
          const duration = Date.now() - start;
          if (audit) {
            await audit.record("tool.end", { tool: tool.name, success: result.success, durationMs: duration }).catch(() => {});
          }
          debug("Tool executed", { tool: tool.name, durationMs: duration, success: result.success });
          return result;
        } catch (err) {
          const duration = Date.now() - start;
          const message = err instanceof Error ? err.message : String(err);
          error("Tool execution threw", { tool: tool.name, error: message, durationMs: duration });
          if (audit) {
            await audit.record("tool.error", { tool: tool.name, error: message, durationMs: duration }).catch(() => {});
          }
          return { success: false, error: message };
        }
      }
    };
  }

  abstract run(args: any): Promise<{ success: boolean; data?: unknown; error?: string; metadata?: Record<string, unknown> }>;

  protected ok(data?: unknown, metadata?: Record<string, unknown>): { success: boolean; data?: unknown; metadata?: Record<string, unknown> } {
    return { success: true, data, metadata };
  }

  protected fail(error: string, data?: unknown): { success: boolean; error: string; data?: unknown } {
    return { success: false, error, data };
  }
}
