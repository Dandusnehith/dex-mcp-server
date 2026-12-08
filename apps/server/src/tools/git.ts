/**
 * GROUP 14 — Git Engine tools.
 * Git status, diff, log, branches, remotes. Write operations require approval.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_GIT_WRITE } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

function runGit(cwd: string, gitArgs: string[]): { code: number; stdout: string; stderr: string } {
  const { spawnSync } = require("child_process");
  const result = spawnSync("git", gitArgs, { cwd: cwd, encoding: "utf8", timeout: 120000 });
  return { code: result.status ?? -1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

export function registerGitTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleGitTool(
      "dex_git_status",
      "Show the working tree status of a Git repository within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const result = runGit(resolvedPath, ["status", "--porcelain=v1", "--branch"]);
        return { success: result.code === 0, data: { path: resolvedPath, stdout: result.stdout, stderr: result.stderr, clean: result.stdout.trim() === "" } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_diff",
      "Show the diff of a Git repository within an approved workspace.",
      z.object({ path: z.string().min(1), cached: z.boolean().default(false) }),
      PERMISSION_READ,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const gitArgs = ["diff"];
        if (args.cached) gitArgs.push("--cached");
        const result = runGit(resolvedPath, gitArgs);
        return { success: result.code === 0, data: { path: resolvedPath, diff: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_log",
      "Show recent commit history of a Git repository within an approved workspace.",
      z.object({ path: z.string().min(1), limit: z.number().int().positive().default(20) }),
      PERMISSION_READ,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const limit = Number(args.limit) || 20;
        const result = runGit(resolvedPath, ["log", "--oneline", "-n", String(limit)]);
        return { success: result.code === 0, data: { path: resolvedPath, log: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_branches",
      "List branches of a Git repository within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const result = runGit(resolvedPath, ["branch", "-a"]);
        return { success: result.code === 0, data: { path: resolvedPath, branches: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_remotes",
      "Show remotes of a Git repository within an approved workspace.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const result = runGit(resolvedPath, ["remote", "-v"]);
        return { success: result.code === 0, data: { path: resolvedPath, remotes: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_stage",
      "Stage changes in a Git repository. Requires GIT_WRITE approval.",
      z.object({ path: z.string().min(1), pathspec: z.string().default(".") }),
      PERMISSION_GIT_WRITE,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const result = runGit(resolvedPath, ["add", String(args.pathspec)]);
        return { success: result.code === 0, data: { path: resolvedPath, staged: result.code === 0, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_commit",
      "Commit staged changes. Requires GIT_WRITE approval.",
      z.object({ path: z.string().min(1), message: z.string().min(1) }),
      PERMISSION_GIT_WRITE,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const result = runGit(resolvedPath, ["commit", "-m", String(args.message)]);
        return { success: result.code === 0, data: { path: resolvedPath, committed: result.code === 0, stdout: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_push",
      "Push to a remote. Requires GIT_WRITE approval.",
      z.object({ path: z.string().min(1), remote: z.string().default("origin"), branch: z.string().optional() }),
      PERMISSION_GIT_WRITE,
      120000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const gitArgs = ["push", String(args.remote)];
        if (args.branch) gitArgs.push(String(args.branch));
        const result = runGit(resolvedPath, gitArgs);
        return { success: result.code === 0, data: { path: resolvedPath, pushed: result.code === 0, stdout: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_pull",
      "Pull from a remote. Requires GIT_WRITE approval.",
      z.object({ path: z.string().min(1), remote: z.string().default("origin"), branch: z.string().optional() }),
      PERMISSION_GIT_WRITE,
      120000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const gitArgs = ["pull", String(args.remote)];
        if (args.branch) gitArgs.push(String(args.branch));
        const result = runGit(resolvedPath, gitArgs);
        return { success: result.code === 0, data: { path: resolvedPath, pulled: result.code === 0, stdout: result.stdout, stderr: result.stderr } };
      }
    )
  );

  registry.register(
    new SimpleGitTool(
      "dex_git_branch_create",
      "Create a new branch. Requires GIT_WRITE approval.",
      z.object({ path: z.string().min(1), branch: z.string().min(1) }),
      PERMISSION_GIT_WRITE,
      30000,
      "git", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const result = runGit(resolvedPath, ["checkout", "-b", String(args.branch)]);
        return { success: result.code === 0, data: { path: resolvedPath, branch: args.branch, created: result.code === 0, stderr: result.stderr } };
      }
    )
  );
}

class SimpleGitTool extends DexTool {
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




