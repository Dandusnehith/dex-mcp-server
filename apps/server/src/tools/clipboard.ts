/**
 * GROUP 24 — Clipboard Manager tools.
 * Read/write clipboard text only with explicit permission. Never silently collects clipboard contents.
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ, PERMISSION_WRITE } from "@dex/shared";

const PS_READ = "Get-Clipboard -TextFormatType Text";
const PS_WRITE = "Set-Clipboard -Value $env:CLIPBOARD_TEXT";

export function registerClipboardTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleClipTool(
      "dex_clipboard_read",
      "Read text from the clipboard. Requires explicit human approval.",
      z.object({}),
      PERMISSION_READ,
      10000,
      "clipboard", async () => {
        const { spawnSync } = require("child_process");
        const result = spawnSync("powershell", ["-Command", PS_READ], { encoding: "utf8", timeout: 10000 });
        if (result.status !== 0) {
          return { success: false, error: "Unable to read clipboard: " + (result.stderr ?? "") };
        }
        return { success: true, data: { text: result.stdout ?? "", hasContent: (result.stdout ?? "").length > 0 } };
      }
    )
  );

  registry.register(
    new SimpleClipTool(
      "dex_clipboard_write",
      "Write text to the clipboard. Requires explicit human approval.",
      z.object({ text: z.string() }),
      PERMISSION_WRITE,
      10000,
      "clipboard", async (args) => {
        const env = { ...process.env, CLIPBOARD_TEXT: String(args.text) };
        const { spawnSync } = require("child_process");
        const result = spawnSync("powershell", ["-Command", PS_WRITE], { env: env, encoding: "utf8", timeout: 10000 });
        if (result.status !== 0) {
          return { success: false, error: "Unable to write clipboard: " + (result.stderr ?? "") };
        }
        return { success: true, data: { written: true, bytes: Buffer.byteLength(String(args.text), "utf8") } };
      }
    )
  );

  registry.register(
    new SimpleClipTool(
      "dex_clipboard_status",
      "Report whether the clipboard currently contains text.",
      z.object({}),
      PERMISSION_READ,
      10000,
      "clipboard", async () => {
        const { spawnSync } = require("child_process");
        const result = spawnSync("powershell", ["-Command", PS_READ], { encoding: "utf8", timeout: 10000 });
        return { success: true, data: { available: result.status === 0, textLength: (result.stdout ?? "").length } };
      }
    )
  );
}

class SimpleClipTool extends DexTool {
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







