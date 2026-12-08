/**
 * DEX logger.
 * CRITICAL: Never writes to process.stdout. STDOUT is reserved for MCP protocol
 * communication only. Logs go to stderr and/or rotating log files.
 */

import { createWriteStream, existsSync, mkdirSync } from "fs";
import { join } from "path";

const LOG_LEVELS: Record<string, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

let currentLevel = LOG_LEVELS.info;
let fileStream: import("fs").WriteStream | null = null;
let logToFile = false;

interface LogContext {
  [key: string]: unknown;
}

export function initLogger(level: string, toFile: boolean, logDir: string): void {
  currentLevel = LOG_LEVELS[level] ?? LOG_LEVELS.info;
  logToFile = toFile;

  if (logToFile) {
    try {
      if (!existsSync(logDir)) {
        mkdirSync(logDir, { recursive: true });
      }
      fileStream = createWriteStream(join(logDir, "dex-server.log"), {
        flags: "a",
        encoding: "utf8"
      });
    } catch {
      fileStream = null;
    }
  }
}

export function shutdownLogger(): void {
  if (fileStream) {
    fileStream.end(() => {
      /* stream closed */
    });
    fileStream = null;
  }
}

function formatMessage(level: string, message: string, ctx?: LogContext): string {
  const ts = new Date().toISOString();
  const parts = [`[${ts}] [${level.toUpperCase()}] ${message}`];
  if (ctx && Object.keys(ctx).length > 0) {
    parts.push(`ctx=${JSON.stringify(ctx)}`);
  }
  return parts.join(" ");
}

function writeToFile(level: string, message: string, ctx?: LogContext): void {
  if (!fileStream || !logToFile) return;
  try {
    fileStream.write(formatMessage(level, message, ctx) + "\n");
  } catch {
    /* ignore file write failures */
  }
}

export function debug(message: string, ctx?: LogContext): void {
  if (currentLevel <= LOG_LEVELS.debug) {
    writeToFile("debug", message, ctx);
    process.stderr.write(`[DEBUG] ${message}\n`);
  }
}

export function info(message: string, ctx?: LogContext): void {
  if (currentLevel <= LOG_LEVELS.info) {
    writeToFile("info", message, ctx);
    process.stderr.write(`[INFO] ${message}\n`);
  }
}

export function warn(message: string, ctx?: LogContext): void {
  if (currentLevel <= LOG_LEVELS.warn) {
    writeToFile("warn", message, ctx);
    process.stderr.write(`[WARN] ${message}\n`);
  }
}

export function error(message: string, ctx?: LogContext): void {
  if (currentLevel <= LOG_LEVELS.error) {
    writeToFile("error", message, ctx);
    process.stderr.write(`[ERROR] ${message}\n`);
  }
}
