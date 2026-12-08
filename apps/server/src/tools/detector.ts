/**
 * GROUP 22 — Application Detector tools.
 * Finds installed software, executable locations, and version info.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";

const QUOTE = String.fromCharCode(34);

export function registerDetectorTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleTool(
      "dex_detector_list_apps",
      "Report commonly used development applications and whether they are installed on this machine.",
      z.object({}),
      PERMISSION_READ,
      15000,
      "detection",
      async () => {
        const { execSync } = require("child_process");
        const apps: Array<{ id: string; name: string; installed: boolean; path?: string; version?: string }> = [];

        const probes: Array<{ id: string; name: string; whereNames: string[] }> = [
          { id: "node", name: "Node.js", whereNames: ["node", "node.exe"] },
          { id: "python", name: "Python", whereNames: ["python", "python.exe", "py", "py.exe"] },
          { id: "git", name: "Git", whereNames: ["git", "git.exe"] },
          { id: "cmake", name: "CMake", whereNames: ["cmake", "cmake.exe"] },
          { id: "blender", name: "Blender", whereNames: ["blender", "blender.exe", "blender-launcher.exe"] },
          { id: "java", name: "Java", whereNames: ["java", "java.exe"] },
          { id: "gradle", name: "Gradle", whereNames: ["gradle", "gradle.bat"] },
          { id: "rust", name: "Rust (rustc)", whereNames: ["rustc", "rustc.exe"] },
          { id: "cargo", name: "Cargo", whereNames: ["cargo", "cargo.exe"] },
          { id: "devenv", name: "Visual Studio", whereNames: ["devenv", "devenv.exe"] }
        ];

        for (const probe of probes) {
          let installed = false;
          let pathResolved: string | undefined;
          let version: string | undefined;
          for (const name of probe.whereNames) {
            try {
              const resolved = execSync("where " + name, { encoding: "utf8", timeout: 4000 }).trim().split("\n")[0];
              if (resolved) {
                installed = true;
                pathResolved = resolved;
                break;
              }
            } catch {
              // continue
            }
          }
          if (installed && pathResolved) {
            try {
              const out = execSync(QUOTE + pathResolved + QUOTE + " --version", { encoding: "utf8", timeout: 6000 }).trim();
              version = out ? out.split("\n")[0] : "unknown";
            } catch {
              version = "unknown";
            }
          }
          apps.push({ id: probe.id, name: probe.name, installed: installed, path: pathResolved, version: version });
        }

        return { success: true, data: { apps: apps } };
      }
    )
  );
}

class SimpleTool extends DexTool {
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







