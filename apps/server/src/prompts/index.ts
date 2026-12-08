/**
 * DEX MCP prompts.
 * Structured, reusable instructions for the connected AI client. Not
 * autonomous workflows; they provide context and steps to the agent.
 */

import { info } from "../logger";
import {
  ListPromptsRequestSchema,
  GetPromptRequestSchema
} from "@modelcontextprotocol/sdk/types.js";

const PROMPTS: Array<{
  name: string;
  description: string;
  arguments: Array<{ name: string; description: string; required?: boolean }>;
  render: (args: Record<string, unknown>) => string;
}> = [
  {
    name: "analyze-project",
    description: "Inspect a project and produce a structured report.",
    arguments: [{ name: "projectPath", description: "Path to the project directory to analyze", required: true }],
    render: (args) =>
      "Analyze the project at " + String(args.projectPath) + ".\n\nProduce a structured report covering: project type, languages, frameworks, dependencies, entry points, important directories, build commands, test commands, git status, configuration, documentation, and potential problems. Cite actual files observed."
  },
  {
    name: "diagnose-build",
    description: "Diagnose a failed build from compiler/output logs.",
    arguments: [{ name: "buildOutput", description: "Build log or error output", required: true }, { name: "projectPath", description: "Path to the project being built", required: false }],
    render: (args) =>
      "Diagnose this build failure.\n\nBuild output:\n" + String(args.buildOutput) + "\n\nProject: " + String(args.projectPath || "(not specified)") + "\n\nIdentify the likely cause, suggest concrete fixes, and list commands to verify the fix."
  },
  {
    name: "investigate-compiler-error",
    description: "Investigate a compiler error and suggest fixes.",
    arguments: [{ name: "errorMessage", description: "The compiler error message", required: true }, { name: "filePath", description: "Source file where the error occurred", required: false }, { name: "language", description: "Programming language", required: false }],
    render: (args) =>
      "Investigate this compiler error.\n\nError: " + String(args.errorMessage) + "\nFile: " + String(args.filePath || "(unknown)") + "\nLanguage: " + String(args.language || "(unknown)") + "\n\nExplain what the error means, likely causes, and steps to fix it."
  },
  {
    name: "review-git-repo",
    description: "Review a Git repository: status, branches, recent history, remotes.",
    arguments: [{ name: "repoPath", description: "Path to the Git repository", required: true }],
    render: (args) =>
      "Review the Git repository at " + String(args.repoPath) + ".\n\nReport: current branch, uncommitted changes, recent commits (last 10), remotes, and any obvious issues."
  },
  {
    name: "dev-environment-report",
    description: "Prepare a development environment report for the local machine.",
    arguments: [],
    render: () =>
      "Prepare a development environment report.\n\nInclude: OS version, architecture, memory, disk space, detected runtimes (Node.js, npm, Python, pip, Git, CMake, Java, Gradle, Rust, Blender, Unity, Unreal Engine, Roblox Studio), installed IDEs, and PATH summary."
  },
  {
    name: "security-audit",
    description: "Audit a project for common security problems.",
    arguments: [{ name: "projectPath", description: "Path to the project directory", required: true }],
    render: (args) =>
      "Audit the project at " + String(args.projectPath) + " for common security problems.\n\nCheck for: hardcoded secrets/tokens, insecure dependencies, unsafe command construction, path traversal risks, exposed configuration files. Report findings with file paths and severity."
  },
  {
    name: "inspect-minecraft-mod",
    description: "Inspect Minecraft mod metadata (Fabric/Forge/NeoForge).",
    arguments: [{ name: "projectPath", description: "Path to the Minecraft mod project", required: true }],
    render: (args) =>
      "Inspect the Minecraft mod project at " + String(args.projectPath) + ".\n\nReport: mod loader, Minecraft version, mod metadata, dependencies, Java source structure, build files, and recommended next steps."
  },
  {
    name: "analyze-roblox-luau",
    description: "Analyze Roblox Luau scripts for common issues.",
    arguments: [{ name: "projectPath", description: "Path to the Roblox project", required: true }],
    render: (args) =>
      "Analyze the Roblox project at " + String(args.projectPath) + ".\n\nReport: Rojo usage, Luau scripts, common issues, project structure validation, and script-generation suggestions."
  },
  {
    name: "inspect-blender-integration",
    description: "Inspect Blender integration status.",
    arguments: [{ name: "blenderPath", description: "Path to Blender executable", required: false }],
    render: (args) =>
      "Inspect Blender integration.\n\nBlender path: " + String(args.blenderPath || "(auto-detect)") + "\n\nReport: Blender installation, version, configured MCP endpoint, connection status, and available Blender MCP tools."
  },
  {
    name: "release-checklist",
    description: "Create a release checklist for the current project.",
    arguments: [{ name: "version", description: "Target release version", required: true }],
    render: (args) =>
      "Create a release checklist for version " + String(args.version) + ".\n\nInclude: changelog, version bump, tests, build, checksums, Git tag, release notes, publication, rollback plan."
  },
  {
    name: "pull-request-summary",
    description: "Prepare a GitHub pull request summary.",
    arguments: [{ name: "repo", description: "Repository owner/name", required: true }, { name: "prNumber", description: "Pull request number", required: true }],
    render: (args) =>
      "Prepare a pull request summary for " + String(args.repo) + " #" + String(args.prNumber) + ".\n\nInclude: description of changes, files affected, build/test status, breaking changes, review checklist."
  },
  {
    name: "investigate-failed-tests",
    description: "Investigate failed automated tests.",
    arguments: [{ name: "testOutput", description: "Test runner output", required: true }, { name: "projectPath", description: "Path to the project", required: false }],
    render: (args) =>
      "Investigate these failed tests.\n\nOutput:\n" + String(args.testOutput) + "\n\nProject: " + String(args.projectPath || "(not specified)") + "\n\nList each failure, likely cause, and steps to fix and re-run."
  },
  {
    name: "review-architecture",
    description: "Review project architecture.",
    arguments: [{ name: "projectPath", description: "Path to the project directory", required: true }],
    render: (args) =>
      "Review the architecture of the project at " + String(args.projectPath) + ".\n\nCover: module structure, dependency direction, entry points, framework choices, data flow, strengths, weaknesses, improvements."
  },
  {
    name: "generate-documentation",
    description: "Generate technical documentation from actual project metadata.",
    arguments: [{ name: "projectPath", description: "Path to the project directory", required: true }],
    render: (args) =>
      "Generate technical documentation for the project at " + String(args.projectPath) + ".\n\nUse only actual project metadata. Include: overview, installation, usage, configuration, API reference from actual code, build/test commands, troubleshooting. Do not fabricate features."
  },
  {
    name: "backup-report",
    description: "Prepare a project backup report.",
    arguments: [{ name: "projectPath", description: "Path to the project directory", required: true }, { name: "backupPath", description: "Path to the backup archive", required: true }],
    render: (args) =>
      "Prepare a backup report.\n\nProject: " + String(args.projectPath) + "\nBackup: " + String(args.backupPath) + "\n\nInclude: backup date, contents, size, verification status, restore instructions, retention notes."
  }
];

export function registerPrompts(server: any): void {
  info("Registering MCP prompts");

  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: PROMPTS.map((p) => ({
        name: p.name,
        description: p.description,
        arguments: p.arguments.map((a) => ({ name: a.name, description: a.description, required: a.required }))
      }))
    };
  });

  server.setRequestHandler(GetPromptRequestSchema, async (request: any) => {
    const name = request.params.name;
    const prompt = PROMPTS.find((p) => p.name === name);
    if (!prompt) {
      throw new Error("Unknown prompt: " + name);
    }
    const args = request.params.arguments ?? {};
    return {
      description: prompt.description,
      messages: [
        {
          role: "user",
          content: { type: "text", text: prompt.render(args) }
        }
      ]
    };
  });
}
