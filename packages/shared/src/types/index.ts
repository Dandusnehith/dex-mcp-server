/**
 * Shared TypeScript types for DEX MCP Server.
 * (Permission, IntegrationState, ApprovalStatus are exported from constants.)
 */

import type { Permission, IntegrationState } from "../constants";

export interface DexToolMetadata {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  permission: Permission;
  timeoutMs: number;
  category: string;
  destructive: boolean;
  requiresApproval: boolean;
}

export interface DexToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface IntegrationInfo {
  id: string;
  name: string;
  category: string;
  state: IntegrationState;
  installed: boolean;
  configured: boolean;
  connected: boolean;
  verified: boolean;
  details: Record<string, unknown>;
  capabilities: string[];
  error?: string;
}

export interface ManagedProcess {
  id: string;
  name: string;
  command: string;
  arguments: string[];
  workingDirectory: string;
  pid: number | null;
  startedAt: string | null;
  stoppedAt: string | null;
  status: "running" | "stopped" | "error";
  output: string[];
  exitCode: number | null;
}
