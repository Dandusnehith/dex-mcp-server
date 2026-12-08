/**
 * Zod validation schema for DEX configuration.
 * Invalid configuration must fail with a useful error message.
 */

import { z } from "zod";

const workspaceSchema = z.object({
  name: z.string().min(1).max(128),
  path: z.string().min(1),
  read: z.boolean().default(true),
  write: z.boolean().default(false),
  description: z.string().optional()
});

const commandPolicySchema = z.object({
  allowList: z.array(z.string()).default([]),
  blockedList: z.array(z.string()).default([]),
  requireApproval: z.array(z.string()).default([])
});

const integrationSettingsSchema = z.record(z.string(), z.any()).default({});

export const configSchema = z.object({
  version: z.string(),
  server: z.object({
    name: z.string(),
    transport: z.enum(["stdio", "streamable-http"]).default("stdio"),
    http: z.object({
      enabled: z.boolean().default(false),
      host: z.string().default("127.0.0.1"),
      port: z.number().int().min(1).max(65535).default(41735),
      requireAuth: z.boolean().default(true),
      allowedOrigins: z.array(z.string()).default(["http://127.0.0.1"])
    })
  }),
  workspaces: z.object({
    default: z.string(),
    allowed: z.array(workspaceSchema)
  }),
  permissions: z.object({
    defaultLevel: z.enum(["READ", "WRITE", "EXECUTE", "INSTALL", "GIT_WRITE", "PROCESS_CONTROL", "ADMINISTRATIVE"]).default("READ"),
    requireApprovalFor: z.array(z.string()).default(["WRITE", "EXECUTE", "INSTALL", "GIT_WRITE", "PROCESS_CONTROL"])
  }),
  commands: commandPolicySchema,
  execution: z.object({
    defaultTimeoutMs: z.number().int().positive().default(60000),
    maxTimeoutMs: z.number().int().positive().default(600000),
    maxConcurrent: z.number().int().positive().default(8),
    maxOutputBytes: z.number().int().positive().default(4194304)
  }),
  files: z.object({
    maxReadBytes: z.number().int().positive().default(2097152),
    maxWriteBytes: z.number().int().positive().default(2097152)
  }),
  integrations: integrationSettingsSchema,
  database: z.object({
    path: z.string().optional(),
    migrations: z.boolean().default(true),
    backup: z.boolean().default(true)
  }),
  logging: z.object({
    level: z.enum(["debug", "info", "warn", "error"]).default("info"),
    file: z.boolean().default(true),
    maxFileSizeBytes: z.number().int().positive().default(10485760),
    maxFiles: z.number().int().positive().default(5)
  }),
  dashboard: z.object({
    enabled: z.boolean().default(true),
    host: z.string().default("127.0.0.1"),
    port: z.number().int().min(1).max(65535).default(41736),
    authEnabled: z.boolean().default(true),
    sessionTtlMs: z.number().int().positive().default(86400000)
  }),
  approvals: z.object({
    enabled: z.boolean().default(true),
    ttlMs: z.number().int().positive().default(3600000),
    requireHumanConfirmation: z.boolean().default(true)
  })
});

export type DexConfig = z.infer<typeof configSchema>;
