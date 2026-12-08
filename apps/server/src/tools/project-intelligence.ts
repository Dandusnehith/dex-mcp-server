/**
 * Advanced — Project Intelligence tool.
 * Inspects an approved project and generates a structured report from actual metadata.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

export function registerProjectIntelligenceTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleIntelTool(
      "dex_project_analyze",
      "Analyze an approved project and generate a structured report from actual metadata.",
      z.object({ path: z.string().min(1) }),
      PERMISSION_READ,
      60000,
      "intelligence", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path));
        const fs = require("fs");
        const path = require("path");
        if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isDirectory()) {
          return { success: false, error: "Not a directory: " + resolvedPath };
        }
        const entries = fs.readdirSync(resolvedPath);
        const report: any = {
          path: resolvedPath,
          projectType: "unknown",
          languages: [],
          frameworks: [],
          dependencies: [],
          entryPoints: [],
          importantDirectories: [],
          buildCommands: [],
          testCommands: [],
          gitStatus: null,
          configuration: [],
          documentation: [],
          potentialProblems: []
        };
        const pkg = path.join(resolvedPath, "package.json");
        if (fs.existsSync(pkg)) {
          try {
            const content = JSON.parse(fs.readFileSync(pkg, "utf8"));
            report.projectType = "node";
            report.languages.push("JavaScript/TypeScript");
            if (content.dependencies) report.dependencies.push(...Object.entries(content.dependencies as Record<string, string>).map(([n, v]) => n + "@" + v));
            if (content.devDependencies) report.dependencies.push(...Object.entries(content.devDependencies as Record<string, string>).map(([n, v]) => n + "@" + v));
            if (content.scripts) {
              if (content.scripts.build) report.buildCommands.push("npm run build");
              if (content.scripts.test) report.testCommands.push("npm test");
            }
            if (content.main) report.entryPoints.push(content.main);
          } catch { /* parse best effort */ }
        }
        if (fs.existsSync(path.join(resolvedPath, "tsconfig.json"))) {
          report.languages.push("TypeScript");
          report.configuration.push("tsconfig.json");
        }
        if (fs.existsSync(path.join(resolvedPath, "requirements.txt"))) {
          report.languages.push("Python");
          report.projectType = report.projectType === "unknown" ? "python" : report.projectType + "+python";
          report.configuration.push("requirements.txt");
          report.buildCommands.push("pip install -r requirements.txt");
        }
        if (fs.existsSync(path.join(resolvedPath, "pom.xml"))) {
          report.languages.push("Java");
          report.frameworks.push("Maven");
          report.buildCommands.push("mvn package");
        }
        if (fs.existsSync(path.join(resolvedPath, "build.gradle")) || fs.existsSync(path.join(resolvedPath, "build.gradle.kts"))) {
          report.languages.push("Java/Kotlin");
          report.frameworks.push("Gradle");
          report.buildCommands.push("gradle build");
        }
        if (fs.existsSync(path.join(resolvedPath, "CMakeLists.txt"))) {
          report.languages.push("C/C++");
          report.frameworks.push("CMake");
          report.buildCommands.push("cmake --build build");
        }
        if (fs.existsSync(path.join(resolvedPath, ".git"))) report.importantDirectories.push(".git");
        if (fs.existsSync(path.join(resolvedPath, "README.md"))) report.documentation.push("README.md");
        const commonDirs = ["src", "lib", "app", "components", "pages"];
        for (const d of commonDirs) {
          if (fs.existsSync(path.join(resolvedPath, d))) report.importantDirectories.push(d);
        }
        for (const f of entries) {
          if (f.match(/\.(md|txt|rst)$/i)) report.documentation.push(f);
        }
        if (!fs.existsSync(path.join(resolvedPath, "package.json")) && !fs.existsSync(pkg)) report.potentialProblems.push("No recognizable project manifest found");
        try {
          const { execSync } = require("child_process");
          const out = execSync("git status --porcelain", { cwd: resolvedPath, encoding: "utf8", timeout: 5000 }).trim();
          report.gitStatus = { clean: out === "", changedFiles: out ? out.split("\n").length : 0 };
        } catch {
          report.gitStatus = { clean: null, changedFiles: null, note: "Not a Git repository or git unavailable" };
        }
        return { success: true, data: report };
      }
    )
  );
}

class SimpleIntelTool extends DexTool {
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







