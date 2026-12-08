/**
 * Advanced — Configuration Manager tools.
 * Inspect, validate, and export DEX configuration (public parts only).
 */

import { DexTool } from "./base";
import { z } from "zod";
import { PERMISSION_READ } from "@dex/shared";
import { getUserConfigPath } from "../config";

export function registerConfigManagerTools(server: any, registry: any, config: any, deps: any): void {
  registry.register(
    new SimpleCfgTool(
      "dex_config_inspect",
      "Inspect the public (non-secret) DEX configuration.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "config", async () => {
        return {
          success: true,
          data: {
            transport: config.server.transport,
            httpEnabled: config.server.http.enabled,
            httpHost: config.server.http.host,
            httpPort: config.server.http.port,
            httpRequireAuth: config.server.http.requireAuth,
            workspaces: config.workspaces.allowed.map((w: any) => ({ name: w.name, read: w.read, write: w.write })),
            defaultPermissionLevel: config.permissions.defaultLevel,
            requireApprovalFor: config.permissions.requireApprovalFor,
            defaultTimeoutMs: config.execution.defaultTimeoutMs,
            maxOutputBytes: config.execution.maxOutputBytes,
            maxReadBytes: config.files.maxReadBytes,
            maxWriteBytes: config.files.maxWriteBytes,
            loggingLevel: config.logging.level,
            dashboardEnabled: config.dashboard.enabled,
            dashboardHost: config.dashboard.host,
            dashboardPort: config.dashboard.port,
            dashboardAuthEnabled: config.dashboard.authEnabled,
            approvalsEnabled: config.approvals.enabled,
            userConfigPath: getUserConfigPath()
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCfgTool(
      "dex_config_validate",
      "Validate the current DEX configuration and report any problems.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "config", async () => {
        const pathModule = require("path");
        const repoRoot = pathModule.resolve(__dirname, "..", "..");
        const fs = require("fs");
        const defaultPathOk = fs.existsSync(pathModule.join(repoRoot, "config", "default.json"));
        const userPath = getUserConfigPath();
        const userExists = fs.existsSync(userPath);
        let userValid = true;
        let userError: string | undefined;
        if (userExists) {
          try {
            JSON.parse(fs.readFileSync(userPath, "utf8"));
          } catch (err) {
            userValid = false;
            userError = err instanceof Error ? err.message : String(err);
          }
        }
        return {
          success: true,
          data: {
            defaultConfigFound: defaultPathOk,
            userConfigExists: userExists,
            userConfigValid: userValid,
            userConfigError: userError
          }
        };
      }
    )
  );

  registry.register(
    new SimpleCfgTool(
      "dex_config_export",
      "Export the public DEX configuration as JSON.",
      z.object({}),
      PERMISSION_READ,
      5000,
      "config", async () => {
        return {
          success: true,
          data: {
            version: config.version,
            server: { transport: config.server.transport, http: { enabled: config.server.http.enabled, host: config.server.http.host, port: config.server.http.port, requireAuth: config.server.http.requireAuth } },
            workspaces: config.workspaces.allowed,
            permissions: config.permissions,
            execution: config.execution,
            files: config.files,
            logging: { level: config.logging.level },
            dashboard: { enabled: config.dashboard.enabled, host: config.dashboard.host, port: config.dashboard.port, authEnabled: config.dashboard.authEnabled },
            approvals: { enabled: config.approvals.enabled }
          }
        };
      }
    )
  );
}

class SimpleCfgTool extends DexTool {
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







