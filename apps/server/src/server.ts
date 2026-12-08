/**
 * DEX MCP Server core.
 * Creates the MCP server instance, registers tools/resources/prompts, and
 * provides STDIO (primary) and optional Streamable HTTP transports.
 */

import { info, error, debug } from "./logger";
import { type DexConfig } from "@dex/shared";
import { ToolRegistry } from "./tools/registry";
import { workspaceGuard } from "./security/workspace-guard";
import { ApprovalEngine } from "./security/approval-engine";
import { AuditLogger } from "./security/audit-logger";
import { DexDatabase as Database } from "./database";
import { createDashboardApi } from "./dashboard-api/server";
import { registerSystemTools } from "./tools/system";
import { registerProcessTools } from "./tools/process";
import { registerDiskTools } from "./tools/disk";
import { registerEnvironmentTools } from "./tools/environment";
import { registerEventTools } from "./tools/events";
import { registerFileReadTools } from "./tools/file-read";
import { registerFileWriteTools } from "./tools/file-write";
import { registerFileSearchTools } from "./tools/file-search";
import { registerFolderTools } from "./tools/folder";
import { registerFileOpsTools } from "./tools/file-ops";
import { registerCommandTools } from "./tools/command";
import { registerNodeTools } from "./tools/node";
import { registerPythonTools } from "./tools/python";
import { registerGitTools } from "./tools/git";
import { registerCodeAnalyzerTools } from "./tools/code-analyzer";
import { registerBuilderTools } from "./tools/builder";
import { registerTestRunnerTools } from "./tools/test-runner";
import { registerPackageInspectorTools } from "./tools/package-inspector";
import { registerMemoryTools } from "./tools/memory";
import { registerTaskTools } from "./tools/tasks";
import { registerDevLoggerTools } from "./tools/dev-logger";
import { registerDetectorTools } from "./tools/detector";
import { registerScreenshotTools } from "./tools/screenshot";
import { registerClipboardTools } from "./tools/clipboard";
import { registerBlenderTools } from "./tools/blender";
import { registerRobloxTools } from "./tools/roblox";
import { registerMinecraftTools } from "./tools/minecraft";
import { registerCppTools } from "./tools/cpp";
import { registerLocalServerTools } from "./tools/local-server";
import { registerControlCenterTools } from "./tools/control-center";
import { registerProjectIntelligenceTools } from "./tools/project-intelligence";
import { registerConfigManagerTools } from "./tools/config-manager";
import { registerHealthMonitorTools } from "./tools/health-monitor";
import { registerDiagnosticsTools } from "./tools/diagnostics";
import { registerBackupTools } from "./tools/backup";
import { registerProjectContextTools } from "./tools/project-context";
import { registerAiWorkflowTools } from "./tools/ai-workflow";
import { registerResources } from "./resources";
import { registerPrompts } from "./prompts";

type ServerCtor = new (info: any, capabilities: any) => any;
type StdioTransportCtor = new () => any;
type HttpTransportCtor = new (opts: any) => any;
type Schemas = {
  CallToolRequestSchema: any;
  ListToolsRequestSchema: any;
  ListResourcesRequestSchema: any;
  ReadResourceRequestSchema: any;
  ListPromptsRequestSchema: any;
  GetPromptRequestSchema: any;
};
type CallToolRequest = { params: { name: string; arguments?: Record<string, unknown> } };

export interface DexServer {
  initialize(): Promise<void>;
  startStdio(): Promise<void>;
  startHttp(): Promise<void>;
  stop(): void;
}

export function createServer(config: DexConfig): DexServer {
  let server: any;
  const registry = new ToolRegistry();
  let stdioTransport: any = null;
  let httpTransport: any = null;
  let started = false;

  let approvalEngine: ApprovalEngine | null = null;
  let auditLogger: AuditLogger | null = null;
  let db: Database | null = null;
  let dashboardApi: ReturnType<typeof createDashboardApi> | null = null;

  async function loadSdk(): Promise<void> {
    if (server) return;
    const sdkMod = (await import("@modelcontextprotocol/sdk/server")) as any;
    const stdioMod = (await import("@modelcontextprotocol/sdk/server/stdio.js")) as any;
    const httpMod = (await import("@modelcontextprotocol/sdk/server/streamableHttp.js")) as any;
    const typesMod = (await import("@modelcontextprotocol/sdk/types.js")) as any;
    server = new sdkMod.Server(
      {
        name: "dex-mcp-server",
        version: "0.1.0-dev"
      },
      {
        capabilities: {
          tools: {},
          resources: {},
          prompts: {}
        }
      }
    );
    stdioTransport = new stdioMod.StdioServerTransport();
    httpTransport = new httpMod.StreamableHTTPServerTransport({
      sessionIdGenerator: () => require("crypto").randomUUID()
    });
    (globalThis as any).__DEX_SCHEMAS = typesMod;
  }

  async function initialize(): Promise<void> {
    info("Initializing MCP server core");
    await loadSdk();

    db = new Database();
    await db.initialize();
    info("Database initialized");

    auditLogger = new AuditLogger(db);
    approvalEngine = new ApprovalEngine(db, auditLogger);

    const allowed = config.workspaces.allowed.map((w) => ({
      name: w.name,
      path: w.path,
      read: w.read,
      write: w.write
    }));
    workspaceGuard.configure(allowed);
    info("Workspace guard configured", { workspaceCount: allowed.length });

    registerSystemTools(server, registry, config, { approvalEngine, auditLogger, db });
    registerProcessTools(server, registry, config, { approvalEngine, auditLogger, db });
    registerDiskTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerEnvironmentTools(server, registry, config, { auditLogger, db });
    registerEventTools(server, registry, config, { auditLogger, db });
    registerFileReadTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerFileWriteTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerFileSearchTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerFolderTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerFileOpsTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerCommandTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerNodeTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerPythonTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerGitTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerCodeAnalyzerTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerBuilderTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerTestRunnerTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerPackageInspectorTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerMemoryTools(server, registry, config, { db, auditLogger });
    registerTaskTools(server, registry, config, { db, auditLogger });
    registerDevLoggerTools(server, registry, config, { db, auditLogger });
    registerDetectorTools(server, registry, config, { auditLogger, db });
    registerScreenshotTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerClipboardTools(server, registry, config, { approvalEngine, auditLogger, db });
    registerBlenderTools(server, registry, config, { auditLogger, db });
    registerRobloxTools(server, registry, config, { auditLogger, db });
    registerMinecraftTools(server, registry, config, { auditLogger, db });
    registerCppTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerLocalServerTools(server, registry, config, { workspaceGuard, approvalEngine, auditLogger, db });
    registerControlCenterTools(server, registry, config, { registry, auditLogger, db });
    registerProjectIntelligenceTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerConfigManagerTools(server, registry, config, { auditLogger, db });
    registerHealthMonitorTools(server, registry, config, { auditLogger, db });
    registerDiagnosticsTools(server, registry, config, { auditLogger, db });
    registerBackupTools(server, registry, config, { db, auditLogger });
    registerProjectContextTools(server, registry, config, { workspaceGuard, auditLogger, db });
    registerAiWorkflowTools(server, registry, config, { auditLogger, db });

    registerResources(server, { registry, config, workspaceGuard, auditLogger, db });
    registerPrompts(server);
    // {{HANDLERS}}
    const schemas: Schemas = (globalThis as any).__DEX_SCHEMAS ?? {};
    server.setRequestHandler(schemas.ListToolsRequestSchema, async () => {
      return { tools: registry.listTools() };
    });

    server.setRequestHandler(schemas.CallToolRequestSchema, async (request: CallToolRequest) => {
      const name = request.params.name;
      const args = request.params.arguments ?? {};
      const tool = registry.get(name);
      if (!tool) {
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ success: false, error: "Unknown tool: " + name }) }]
        };
      }
      debug("Tool invoked", { tool: name });
      try {
        const result = await tool.execute(args);
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result
        };
      } catch (err) {
        error("Tool execution failed", { tool: name, error: (err as Error).message });
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ success: false, error: (err as Error).message }) }]
        };
      }
    });

    // Start dashboard API (loopback-only, authenticated) when enabled.
    if (config.dashboard.enabled && !dashboardApi) {
      dashboardApi = createDashboardApi(config);
      dashboardApi.setRegistry(registry.listTools());
      try {
        await dashboardApi.start(config.dashboard.port, config.dashboard.host);
      } catch (err) {
        error("Dashboard API failed to start: " + (err as Error).message);
      }
    }

    started = true;
    info("MCP server core initialized", { toolCount: registry.size() });
  }

  async function startStdio(): Promise<void> {
    if (!started) {
      await initialize();
    }
    info("Starting STDIO transport");
    await server.connect(stdioTransport);
    info("STDIO transport connected");
  }

  async function startHttp(): Promise<void> {
    if (!started) {
      await initialize();
    }
    if (!config.server.http.enabled) {
      throw new Error("Streamable HTTP transport is disabled in configuration");
    }
    info("Starting Streamable HTTP transport on " + config.server.http.host + ":" + config.server.http.port);
    await server.connect(httpTransport);
    info("Streamable HTTP transport connected");
  }

  function stop(): void {
    info("Stopping MCP server");
    started = false;
    if (db) {
      try {
        db.close();
      } catch {
        /* best effort */
      }
    }
  }

  return { initialize, startStdio, startHttp, stop };
}
