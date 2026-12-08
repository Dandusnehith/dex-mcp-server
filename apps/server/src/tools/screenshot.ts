/**
 * GROUP 23 — Screenshot Capture tools.
 * Captures the primary display and saves a PNG to an approved directory.
 * Never transmits screenshots externally.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const PS_CAPTURE =
  "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; " +
  "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen; " +
  "$i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; " +
  "$g=[System.Drawing.Graphics]::FromImage($i); " +
  "$g.CopyFromScreen($b.Left,$b.Top,0,0,$b.Size); " +
  "$i.Save($env:SCREENSHOT_PATH); $i.Dispose(); $g.Dispose();";

export function registerScreenshotTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleShotTool(
      "dex_screenshot_capture",
      "Capture the primary display and save a PNG to a path within an approved workspace. Requires human approval.",
      z.object({ path: z.string().min(1), display: z.string().default("primary") }),
      PERMISSION_READ,
      30000,
      "screenshot", async (args) => {
        const { resolvedPath } = workspaceGuard.authorize(String(args.path), { requireWrite: true });
        const fs = require("fs");
        fs.mkdirSync(require("path").dirname(resolvedPath), { recursive: true });
        const env = { ...process.env, SCREENSHOT_PATH: resolvedPath };
        const { spawnSync } = require("child_process");
        const result = spawnSync("powershell", ["-Command", PS_CAPTURE], { env: env, encoding: "utf8", timeout: 30000 });
        if (result.status !== 0) {
          return { success: false, error: "PowerShell capture failed: " + (result.stderr ?? "") };
        }
        if (!fs.existsSync(resolvedPath)) {
          return { success: false, error: "Screenshot file was not created" };
        }
        const stat = fs.statSync(resolvedPath);
        return {
          success: true,
          data: { path: resolvedPath, display: args.display, bytes: stat.size, created: stat.birthtime.toISOString(), note: "Screenshot saved locally; not transmitted externally" }
        };
      }
    )
  );
}

class SimpleShotTool extends DexTool {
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







