/**
 * DEX configuration loader.
 * Loads config/default.json merged with the user configuration file
 * (.dex-mcp.local.json) kept outside the public source tree. Validates with
 * Zod. Invalid config fails with a useful error message.
 */

import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { configSchema, type DexConfig } from "@dex/shared";
import { info, error } from "./logger";

const CONFIG_USER_FILENAME = ".dex-mcp.local.json";

export function getDataDir(): string {
  const envDir = process.env.DEX_DATA_DIR;
  if (envDir) return envDir;
  const appData = process.env.APPDATA || process.env.USERPROFILE || "";
  return join(appData, "DEX-MCP-Server");
}

export function getUserConfigPath(): string {
  return join(getDataDir(), CONFIG_USER_FILENAME);
}

export function getLogDir(): string {
  return join(getDataDir(), "logs");
}

export function getDbDir(): string {
  return join(getDataDir(), "data");
}

export function getDbPath(): string {
  return join(getDbDir(), "dex-mcp.db");
}

function deepMerge(target: unknown, source: unknown): unknown {
  if (
    source !== null &&
    typeof source === "object" &&
    !Array.isArray(source) &&
    target !== null &&
    typeof target === "object" &&
    !Array.isArray(target)
  ) {
    const out: Record<string, unknown> = { ...(target as Record<string, unknown>) };
    for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
      out[key] = deepMerge(out[key], value);
    }
    return out;
  }
  if (Array.isArray(source) && Array.isArray(target)) {
    return [...(target as unknown[]), ...(source as unknown[])];
  }
  return source;
}

export function loadConfig(serverRootDir: string): DexConfig {
  const defaultPath = join(serverRootDir, "config", "default.json");
  let defaultConfig: Record<string, unknown> = {};
  if (existsSync(defaultPath)) {
    try {
      defaultConfig = JSON.parse(readFileSync(defaultPath, "utf8"));
    } catch (err) {
      throw new Error(`Failed to parse default config at ${defaultPath}: ${(err as Error).message}`);
    }
  } else {
    throw new Error(`Default configuration file not found at ${defaultPath}`);
  }

  const userPath = getUserConfigPath();
  let userConfig: Record<string, unknown> = {};
  if (existsSync(userPath)) {
    try {
      userConfig = JSON.parse(readFileSync(userPath, "utf8"));
    } catch (err) {
      throw new Error(`Failed to parse user config at ${userPath}: ${(err as Error).message}`);
    }
    info(`Loaded user configuration from ${userPath}`);
  } else {
    info(`No user configuration found at ${userPath}; using defaults`);
  }

  const merged = deepMerge(defaultConfig, userConfig) as Record<string, unknown>;

  const result = configSchema.safeParse(merged);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("\n  ");
    throw new Error(`Invalid DEX configuration:\n  ${issues}`);
  }

  return result.data as DexConfig;
}

export function createDefaultConfig(): Record<string, unknown> {
  return {
    version: "0.1.0-dev",
    server: {
      transport: "stdio",
      http: {
        enabled: false,
        host: "127.0.0.1",
        port: 41735,
        requireAuth: true,
        allowedOrigins: ["http://127.0.0.1"]
      }
    },
    workspaces: {
      default: "",
      allowed: []
    },
    permissions: {
      defaultLevel: "READ",
      requireApprovalFor: ["WRITE", "EXECUTE", "INSTALL", "GIT_WRITE", "PROCESS_CONTROL"]
    },
    commands: {
      allowList: [],
      blockedList: [],
      requireApproval: []
    },
    execution: {
      defaultTimeoutMs: 60000,
      maxTimeoutMs: 600000,
      maxConcurrent: 8,
      maxOutputBytes: 4194304
    },
    files: {
      maxReadBytes: 2097152,
      maxWriteBytes: 2097152
    },
    integrations: {},
    database: {
      migrations: true,
      backup: true
    },
    logging: {
      level: "info",
      file: true,
      maxFileSizeBytes: 10485760,
      maxFiles: 5
    },
    dashboard: {
      enabled: true,
      host: "127.0.0.1",
      port: 41736,
      authEnabled: true,
      sessionTtlMs: 86400000
    },
    approvals: {
      enabled: true,
      ttlMs: 3600000,
      requireHumanConfirmation: true
    }
  };
}
