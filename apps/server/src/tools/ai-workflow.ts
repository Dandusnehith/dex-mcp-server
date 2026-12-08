/**
 * Advanced — AI Development Workflow tool.
 * Returns the documented AI development workflow. Not an autonomous executor;
 * the MCP tools supply capabilities to the connected AI agent.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

export function registerAiWorkflowTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleWorkflowTool(
      "dex_ai_workflow",
      "Return the documented AI development workflow steps for use with DEX MCP tools.",
      z.object({ projectPath: z.string().optional() }),
      PERMISSION_READ,
      5000,
      "ai-workflow", async (args) => {
        const steps = [
          { step: 1, name: "Inspect project", description: "Use dex_project_analyze, dex_file_read, and dex_code_project_structure to understand the project." },
          { step: 2, name: "Understand requirements", description: "Clarify the goal with the user before making changes." },
          { step: 3, name: "Identify relevant files", description: "Use dex_file_search_code and dex_file_search to locate files to change." },
          { step: 4, name: "Analyze changes", description: "Read current file contents with dex_file_read; check git status with dex_git_status." },
          { step: 5, name: "Implement changes", description: "Use dex_file_write or dex_file_edit with overwrite: true within approved workspaces." },
          { step: 6, name: "Run static checks", description: "Use dex_code_inspect, dex_builder_tsc, or dex_cpp_compile as applicable." },
          { step: 7, name: "Build", description: "Use dex_builder_run with an approved build command (requires approval)." },
          { step: 8, name: "Test", description: "Use dex_test_run or dex_test_detect (requires approval)." },
          { step: 9, name: "Inspect Git diff", description: "Use dex_git_diff and dex_git_status to review changes." },
          { step: 10, name: "Report results", description: "Summarize findings to the user; stage/commit/push only with explicit approval via dex_git_* tools." }
        ];
        return {
          success: true,
          data: {
            projectPath: args.projectPath || "(not specified)",
            title: "DEX AI Development Workflow",
            note: "The AI agent executes these steps manually using DEX MCP tools; DEX does not run autonomously in the background.",
            steps: steps
          }
        };
      }
    )
  );
}

class SimpleWorkflowTool extends DexTool {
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







