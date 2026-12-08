/**
 * DEX MCP Server entry point.
 *
 * CRITICAL STDIO REQUIREMENT: process.stdout is reserved exclusively for MCP
 * protocol messages. All logs, diagnostics, and banners go to stderr or log
 * files. No decorative startup output is ever written to stdout.
 */

import { createServer } from "./server";
import { initLogger, shutdownLogger, info, error } from "./logger";
import { loadConfig } from "./config";

let server: ReturnType<typeof createServer> | null = null;

async function main(): Promise<void> {
  let config: any;
  try {
    const pathModule = require("path");
    const repoRoot = pathModule.resolve(__dirname, "..", "..", "..");
    config = loadConfig(repoRoot);
  } catch (err) {
    error("Failed to load configuration: " + (err as Error).message);
    process.stderr.write("FATAL: " + (err as Error).message + "\n");
    process.exit(1);
  }

  const configModule = require("./config");
  const logDir = configModule.getLogDir();
  initLogger(config.logging.level, config.logging.file, logDir);
  info("DEX MCP Server initializing", { version: "0.1.0-dev", transport: config.server.transport });

  try {
    server = createServer(config);
    await server.initialize();

    if (config.server.transport === "streamable-http") {
      await server.startHttp();
    } else {
      await server.startStdio();
    }

    info("DEX MCP Server ready");
  } catch (err) {
    error("Server startup failed: " + (err as Error).message);
    shutdownLogger();
    process.exit(1);
  }
}

function handleShutdown(signal: string): void {
  info("Received " + signal + ", shutting down gracefully");
  if (server) {
    try {
      server.stop();
    } catch {
      /* best effort */
    }
  }
  shutdownLogger();
  process.exit(0);
}

process.on("SIGINT", () => handleShutdown("SIGINT"));
process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("uncaughtException", (err) => {
  error("Uncaught exception: " + err.message, { stack: err.stack });
  shutdownLogger();
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  error("Unhandled rejection: " + String(reason));
  shutdownLogger();
  process.exit(1);
});

main().catch((err) => {
  error("Fatal startup error: " + (err as Error).message);
  shutdownLogger();
  process.exit(1);
});
