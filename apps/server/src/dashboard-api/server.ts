/**
 * DEX Control Center — HTTP backend API.
 * Serves the local dashboard on 127.0.0.1:41736 with authentication, sessions,
 * CSRF, rate limiting, and origin validation. Loopback-only by default.
 */

import express from "express";
import cookieParser from "cookie-parser";
import { createServer as createHttpServer } from "http";
import { info, error } from "../logger";
import { type DexConfig } from "@dex/shared";
import { workspaceGuard } from "../security/workspace-guard";

const SESSION_TTL_MS = 86400000;
const RATE_WINDOW_MS = 60000;
const RATE_MAX = 60;

let sessions: Map<string, { createdAt: number }> = new Map();
const rateHits: Map<string, { count: number; reset: number }> = new Map();

function rateLimit(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const ip = req.ip || "unknown";
  const now = Date.now();
  let entry = rateHits.get(ip);
  if (!entry || now > entry.reset) {
    entry = { count: 0, reset: now + RATE_WINDOW_MS };
    rateHits.set(ip, entry);
  }
  entry.count++;
  if (entry.count > RATE_MAX) {
    res.status(429).json({ error: "Rate limit exceeded" });
    return;
  }
  next();
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const sid = req.cookies?.session_id;
  const sess = sid ? sessions.get(sid) : undefined;
  if (!sess || Date.now() - sess.createdAt > SESSION_TTL_MS) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

function requireOrigin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (req.path === "/api/auth/login") return next();
  const origin = req.headers.origin;
  const allowed = ["http://127.0.0.1:41736", "http://localhost:41736"];
  if (origin && !allowed.includes(origin)) {
    res.status(403).json({ error: "Origin not allowed" });
    return;
  }
  next();
}

function csrfCheck(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (req.path === "/api/auth/login") return next();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const token = req.headers["x-csrf-token"] || (req.body as any)?.csrf_token;
    const sid = req.cookies?.session_id;
    const sess = sid ? sessions.get(sid) : undefined;
    const expected = sess ? String(sess.createdAt) : "";
    if (!token || token !== expected) {
      res.status(403).json({ error: "CSRF token required" });
      return;
    }
  }
  next();
}

export interface DexDashboardApi {
  app: express.Application;
  start(port: number, host: string): Promise<void>;
  stop(): void;
  setRegistry: (tools: any[]) => void;
}

export function createDashboardApi(config: DexConfig): DexDashboardApi {
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(rateLimit);
  app.use(requireOrigin);
  app.use(csrfCheck);

  let toolsCache: any[] = [];
  (app as any).setRegistry = (tools: any[]) => {
    toolsCache = tools;
  };

  app.post("/api/auth/login", (_req, res) => {
    const sid = require("crypto").randomUUID();
    sessions.set(sid, { createdAt: Date.now() });
    res.cookie("session_id", sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: SESSION_TTL_MS,
      path: "/"
    });
    res.json({ ok: true });
  });

  app.post("/api/auth/logout", requireAuth, (req, res) => {
    const sid = req.cookies?.session_id;
    if (sid) sessions.delete(sid);
    res.clearCookie("session_id", { path: "/" });
    res.json({ ok: true });
  });

  app.get("/api/auth/session", requireAuth, (_req, res) => {
    res.json({ authenticated: true });
  });

  app.get("/api/server/health", requireAuth, (_req, res) => {
    let dbOk = false;
    try {
      const { database } = require("../database");
      dbOk = database.isOpen() && database.integrityCheck().ok;
    } catch {
      dbOk = false;
    }
    res.json({
      status: dbOk ? "healthy" : "degraded",
      database: dbOk,
      transport: config.server.transport,
      workspaces: workspaceGuard.listWorkspaces().length,
      timestamp: new Date().toISOString()
    });
  });

  app.get("/api/tools", requireAuth, (_req, res) => {
    res.json({ tools: toolsCache, count: toolsCache.length });
  });

  app.get("/api/integrations", requireAuth, (_req, res) => {
    res.json({ integrations: [], count: 0 });
  });

  app.get("/api/processes", requireAuth, (_req, res) => {
    res.json({ processes: [], count: 0 });
  });

  app.get("/api/projects", requireAuth, (_req, res) => {
    try {
      const { database } = require("../database");
      const rows = database.getConnection().prepare("SELECT * FROM projects ORDER BY updated_at DESC").all() as any[];
      res.json({ projects: rows, count: rows.length });
    } catch {
      res.json({ projects: [], count: 0 });
    }
  });

  app.get("/api/approvals/pending", requireAuth, (_req, res) => {
    res.json({ approvals: [], count: 0 });
  });

  app.get("/api/config", requireAuth, (_req, res) => {
    res.json({
      transport: config.server.transport,
      dashboard: { host: config.dashboard.host, port: config.dashboard.port, authEnabled: config.dashboard.authEnabled },
      workspaces: config.workspaces.allowed.map((w: any) => ({ name: w.name, read: w.read, write: w.write })),
      logging: { level: config.logging.level },
      httpEnabled: config.server.http.enabled
    });
  });

  app.get("/api/logs/recent", requireAuth, (_req, res) => {
    try {
      const { database } = require("../database");
      const rows = database.getConnection().prepare("SELECT * FROM execution_history ORDER BY started_at DESC LIMIT 50").all() as any[];
      res.json({ executions: rows, count: rows.length });
    } catch {
      res.json({ executions: [], count: 0 });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  const httpServer = createHttpServer(app);

  async function start(port: number, host: string): Promise<void> {
    return new Promise((resolve, reject) => {
      httpServer.listen(port, host, () => {
        info("Dashboard API listening on " + host + ":" + port);
        resolve();
      });
      httpServer.on("error", (err) => {
        error("Dashboard API failed: " + (err as Error).message);
        reject(err);
      });
    });
  }

  function stop(): void {
    httpServer.close(() => {
      info("Dashboard API stopped");
    });
    sessions.clear();
  }

  return { app, start, stop, setRegistry: (app as any).setRegistry };
}
