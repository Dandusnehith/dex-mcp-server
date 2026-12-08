/**
 * Tool registry for DEX MCP Server.
 * Tracks registered tool metadata and dispatches execution.
 */

import { z } from "zod";

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
  permission: string;
  timeoutMs: number;
  category: string;
  destructive: boolean;
  requiresApproval: boolean;
  execute: (args: Record<string, unknown>) => Promise<{ success: boolean; data?: unknown; error?: string; metadata?: Record<string, unknown> }>;
}

export class ToolRegistry {
  private tools: Map<string, ToolDefinition> = new Map();

  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) {
      throw new Error("Duplicate tool registration: " + tool.name);
    }
    this.tools.set(tool.name, tool);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  size(): number {
    return this.tools.size;
  }

  listNames(): string[] {
    return Array.from(this.tools.keys()).sort();
  }

  listTools(): Array<{
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    permission: string;
    timeoutMs: number;
    category: string;
    destructive: boolean;
    requiresApproval: boolean;
  }> {
    return Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: this.schemaToJson(t.inputSchema),
      permission: t.permission,
      timeoutMs: t.timeoutMs,
      category: t.category,
      destructive: t.destructive,
      requiresApproval: t.requiresApproval
    }));
  }

  private schemaToJson(schema: z.ZodTypeAny): Record<string, unknown> {
    try {
      const def = schema._def as { type?: string; shape?: Record<string, z.ZodTypeAny> } | undefined;
      if (def && def.type === "ZodObject") {
        const properties: Record<string, unknown> = {};
        const required: string[] = [];
        const shape = def.shape ?? {};
        for (const [key, child] of Object.entries(shape)) {
          properties[key] = this.childJson(child);
          const childDef = child._def as { type?: string } | undefined;
          if (!(childDef && childDef.type === "ZodOptional")) {
            required.push(key);
          }
        }
        return { type: "object", properties, required };
      }
      return { type: "object", properties: {}, required: [] };
    } catch {
      return { type: "object", properties: {}, required: [] };
    }
  }

  private childJson(schema: z.ZodTypeAny): Record<string, unknown> {
    const def = schema._def as { type?: string } | undefined;
    if (!def) return { type: "string" };
    if (def.type === "ZodString") return { type: "string" };
    if (def.type === "ZodNumber") return { type: "number" };
    if (def.type === "ZodBoolean") return { type: "boolean" };
    if (def.type === "ZodArray") return { type: "array", items: {} };
    if (def.type === "ZodOptional") {
      const inner = (schema as z.ZodOptional<any>).unwrap();
      return this.childJson(inner);
    }
    if (def.type === "ZodEnum") return { type: "string" };
    return { type: "string" };
  }

  validate(name: string, args: Record<string, unknown>): { success: true; data: Record<string, unknown> } | { success: false; error: string } {
    const tool = this.tools.get(name);
    if (!tool) {
      return { success: false, error: "Unknown tool: " + name };
    }
    const result = tool.inputSchema.safeParse(args);
    if (!result.success) {
      const issues = result.error.issues.map((i) => (i.path as unknown[]).join(".") + ": " + i.message).join(", ");
      return { success: false, error: "Invalid input: " + issues };
    }
    return { success: true, data: result.data as Record<string, unknown> };
  }
}
