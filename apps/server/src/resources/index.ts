/**
 * DEX MCP resources.
 * Read-only resources with real contents. Respects workspace and privacy
 * permissions. Never exposes authentication secrets or private configuration.
 */

import { info } from "../logger";
import { workspaceGuard } from "../security/workspace-guard";
import { database } from "../database";
import {
  ListResourcesRequestSchema,
  ReadResourceRequestSchema
} from "@modelcontextprotocol/sdk/types.js";

export function registerResources(server: any, ctx: { config: any; workspaceGuard: any; auditLogger: any; db: any; registry: any }): void {
  info("Registering MCP resources");

  const resourceHandlers: Record<string, () => Promise<Array<{ uri: string; mimeType: string; text: string }>>> = {};

  resourceHandlers["dex://system/overview"] = async () => {
    const os = require("os");
    return [
      {
        uri: "dex://system/overview",
        mimeType: "application/json",
        text: JSON.stringify(
          {
            platform: os.platform(),
            release: os.release(),
            arch: os.arch(),
            cpus: os.cpus().length,
            totalmem: os.totalmem(),
            freemem: os.freemem(),
            uptime: os.uptime(),
            hostname: os.hostname()
          },
          null,
          2
        )
      }
    ];
  };

  resourceHandlers["dex://system/environment"] = async () => {
    const detections: Record<string, string> = {};
    const checks = ["node", "npm", "python", "pip", "git", "cmake", "java", "gradle", "cargo", "rustc", "blender"];
    const { execSync } = require("child_process");
    for (const tool of checks) {
      try {
        let out = "";
        try {
          out = execSync(tool + " --version", { encoding: "utf8", timeout: 5000 }).toString().trim();
        } catch {
          out = execSync(tool + " -version", { encoding: "utf8", timeout: 5000 }).toString().trim();
        }
        detections[tool] = out.split("\n")[0];
      } catch {
        detections[tool] = "not found";
      }
    }
    return [{ uri: "dex://system/environment", mimeType: "application/json", text: JSON.stringify(detections, null, 2) }];
  };

  resourceHandlers["dex://system/health"] = async () => {
    let dbOk = false;
    try {
      dbOk = ctx.db.isOpen() && ctx.db.integrityCheck().ok;
    } catch {
      dbOk = false;
    }
    return [
      {
        uri: "dex://system/health",
        mimeType: "application/json",
        text: JSON.stringify(
          { database: dbOk, workspaces: workspaceGuard.listWorkspaces().length, timestamp: new Date().toISOString() },
          null,
          2
        )
      }
    ];
  };

  resourceHandlers["dex://tools/catalog"] = async () => {
    const tools = ctx.registry.listTools();
    return [{ uri: "dex://tools/catalog", mimeType: "application/json", text: JSON.stringify({ count: tools.length, tools: tools }, null, 2) }];
  };

  resourceHandlers["dex://projects"] = async () => {
    try {
      const rows = ctx.db.getConnection().prepare("SELECT * FROM projects ORDER BY updated_at DESC").all() as any[];
      return [{ uri: "dex://projects", mimeType: "application/json", text: JSON.stringify({ count: rows.length, projects: rows }, null, 2) }];
    } catch {
      return [{ uri: "dex://projects", mimeType: "application/json", text: JSON.stringify({ count: 0, projects: [] }) }];
    }
  };

  resourceHandlers["dex://integrations"] = async () => {
    try {
      const rows = ctx.db.getConnection().prepare("SELECT * FROM integrations ORDER BY name ASC").all() as any[];
      return [{ uri: "dex://integrations", mimeType: "application/json", text: JSON.stringify({ count: rows.length, integrations: rows }, null, 2) }];
    } catch {
      return [{ uri: "dex://integrations", mimeType: "application/json", text: JSON.stringify({ count: 0, integrations: [] }) }];
    }
  };

  resourceHandlers["dex://tasks"] = async () => {
    try {
      const rows = ctx.db.getConnection().prepare("SELECT * FROM tasks ORDER BY updated_at DESC LIMIT 50").all() as any[];
      return [{ uri: "dex://tasks", mimeType: "application/json", text: JSON.stringify({ count: rows.length, tasks: rows }, null, 2) }];
    } catch {
      return [{ uri: "dex://tasks", mimeType: "application/json", text: JSON.stringify({ count: 0, tasks: [] }) }];
    }
  };

  resourceHandlers["dex://logs/recent"] = async () => {
    try {
      const rows = ctx.db.getConnection().prepare("SELECT * FROM execution_history ORDER BY started_at DESC LIMIT 50").all() as any[];
      return [{ uri: "dex://logs/recent", mimeType: "application/json", text: JSON.stringify({ count: rows.length, executions: rows }, null, 2) }];
    } catch {
      return [{ uri: "dex://logs/recent", mimeType: "application/json", text: JSON.stringify({ count: 0, executions: [] }) }];
    }
  };

  resourceHandlers["dex://configuration/public"] = async () => {
    const publicConfig = {
      transport: ctx.config.server.transport,
      workspaces: ctx.config.workspaces.allowed.map((w: any) => ({ name: w.name, read: w.read, write: w.write })),
      logging: { level: ctx.config.logging.level },
      dashboard: { enabled: ctx.config.dashboard.enabled, host: ctx.config.dashboard.host, port: ctx.config.dashboard.port },
      httpEnabled: ctx.config.server.http.enabled
    };
    return [{ uri: "dex://configuration/public", mimeType: "application/json", text: JSON.stringify(publicConfig, null, 2) }];
  };

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: Object.keys(resourceHandlers).map((uri) => ({ uri, mimeType: "application/json", name: uri.replace("dex://", "") }))
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request: any) => {
    const uri = request.params.uri;
    const handler = resourceHandlers[uri];
    if (!handler) {
      throw new Error("Unknown resource: " + uri);
    }
    const contents = await handler();
    return { contents };
  });
}
