/**
 * Shared constants for DEX MCP Server.
 * No user-specific or machine-specific secrets here.
 */

export const DEX_PREFIX = "dex";
export const DEX_SERVER_NAME = "dex-mcp-server";
export const DEX_SERVER_VERSION = "0.1.0-dev";
export const DEX_STUDIO = "DS_DEX_DEV Studios";
export const DEX_CREATOR = "Dandusnehith";

export const DEFAULT_PORT = 41735;
export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_TRANSPORT = "stdio";

export const DEFAULT_WORKSPACE_NAME = "desktop";
export const DEFAULT_READ_ONLY_WORKSPACES: string[] = [];
export const DEFAULT_WRITE_WORKSPACES: string[] = [];

export const EXCLUDED_PATH_NAMES = [
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  ".cache",
  ".dex-work"
];

export const MAX_FILE_READ_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_FILE_WRITE_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_COMMAND_OUTPUT_BYTES = 4 * 1024 * 1024; // 4 MiB
export const DEFAULT_COMMAND_TIMEOUT_MS = 60000;
export const MAX_COMMAND_TIMEOUT_MS = 600000;
export const MAX_CONCURRENT_COMMANDS = 8;

export const PERMISSION_READ = "READ";
export const PERMISSION_WRITE = "WRITE";
export const PERMISSION_EXECUTE = "EXECUTE";
export const PERMISSION_INSTALL = "INSTALL";
export const PERMISSION_GIT_WRITE = "GIT_WRITE";
export const PERMISSION_PROCESS_CONTROL = "PROCESS_CONTROL";
export const PERMISSION_ADMINISTRATIVE = "ADMINISTRATIVE";

export type Permission =
  | typeof PERMISSION_READ
  | typeof PERMISSION_WRITE
  | typeof PERMISSION_EXECUTE
  | typeof PERMISSION_INSTALL
  | typeof PERMISSION_GIT_WRITE
  | typeof PERMISSION_PROCESS_CONTROL
  | typeof PERMISSION_ADMINISTRATIVE;

export const ALL_PERMISSIONS: Permission[] = [
  PERMISSION_READ,
  PERMISSION_WRITE,
  PERMISSION_EXECUTE,
  PERMISSION_INSTALL,
  PERMISSION_GIT_WRITE,
  PERMISSION_PROCESS_CONTROL,
  PERMISSION_ADMINISTRATIVE
];

export const INTEGRATION_STATE_NOT_INSTALLED = "NOT_INSTALLED";
export const INTEGRATION_STATE_NOT_CONFIGURED = "NOT_CONFIGURED";
export const INTEGRATION_STATE_DISCONNECTED = "DISCONNECTED";
export const INTEGRATION_STATE_CONNECTING = "CONNECTING";
export const INTEGRATION_STATE_CONNECTED = "CONNECTED";
export const INTEGRATION_STATE_DEGRADED = "DEGRADED";
export const INTEGRATION_STATE_ERROR = "ERROR";
export const INTEGRATION_STATE_VERIFIED = "VERIFIED";

export type IntegrationState =
  | typeof INTEGRATION_STATE_NOT_INSTALLED
  | typeof INTEGRATION_STATE_NOT_CONFIGURED
  | typeof INTEGRATION_STATE_DISCONNECTED
  | typeof INTEGRATION_STATE_CONNECTING
  | typeof INTEGRATION_STATE_CONNECTED
  | typeof INTEGRATION_STATE_DEGRADED
  | typeof INTEGRATION_STATE_ERROR
  | typeof INTEGRATION_STATE_VERIFIED;

export const INTEGRATION_STATES: IntegrationState[] = [
  INTEGRATION_STATE_NOT_INSTALLED,
  INTEGRATION_STATE_NOT_CONFIGURED,
  INTEGRATION_STATE_DISCONNECTED,
  INTEGRATION_STATE_CONNECTING,
  INTEGRATION_STATE_CONNECTED,
  INTEGRATION_STATE_DEGRADED,
  INTEGRATION_STATE_ERROR,
  INTEGRATION_STATE_VERIFIED
];

export const APPROVAL_PENDING = "pending";
export const APPROVAL_APPROVED = "approved";
export const APPROVAL_REJECTED = "rejected";
export const APPROVAL_EXPIRED = "expired";
export const APPROVAL_REVOKED = "revoked";

export type ApprovalStatus =
  | typeof APPROVAL_PENDING
  | typeof APPROVAL_APPROVED
  | typeof APPROVAL_REJECTED
  | typeof APPROVAL_EXPIRED
  | typeof APPROVAL_REVOKED;

export const DB_FILE_NAME = "dex-mcp.db";

export const CONFIG_DEFAULT_PATH = "config/default.json";
export const CONFIG_USER_FILENAME = ".dex-mcp.local.json";

export const RESOURCE_PREFIX = "dex://";

export const LOG_LEVEL_DEBUG = "debug";
export const LOG_LEVEL_INFO = "info";
export const LOG_LEVEL_WARN = "warn";
export const LOG_LEVEL_ERROR = "error";
