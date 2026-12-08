/**
 * DEX Control Center — React dashboard.
 * Talks to the real local backend API (http://127.0.0.1:41736).
 * Premium dark theme: charcoal, electric blue, purple.
 */

import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Terminal,
  Settings,
  Shield,
  Activity,
  Folder,
  Database,
  Link,
  Bug,
  LogIn,
  LogOut,
  User,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Search,
  Plus,
  Trash2,
  Edit3,
  CheckCircle,
  XCircle,
  Info,
  Play,
  StopCircle,
  BarChart3,
  PieChart
} from "lucide-react";
import "./styles/index.css";
import { api, json } from "./services/api";

const NAV: Array<{ id: string; label: string; icon: any }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "tools", label: "Tool Explorer", icon: Terminal },
  { id: "integrations", label: "Integrations", icon: Link },
  { id: "approvals", label: "Approval Center", icon: Shield },
  { id: "processes", label: "Process Manager", icon: Activity },
  { id: "projects", label: "Projects", icon: Folder },
  { id: "logs", label: "Logs", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "github", label: "GitHub", icon: ExternalLink },
  { id: "diagnostics", label: "Diagnostics", icon: Bug }
];

type Page = (typeof NAV)[number]["id"];

export function App() {
  const [page, setPage] = useState<Page>("overview");
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<any>({});
  const [msg, setMsg] = useState({ text: "", kind: "info" });

  useEffect(() => {
    api.session()
      .then((r) => setAuthed(r.status === 200))
      .catch(() => setAuthed(false));
  }, []);

  const notify = (text: string, kind = "info") => { setMsg({ text, kind }); setTimeout(() => setMsg({ text: "", kind: "info" }), 4000); };
  const BASE = import.meta.env.PROD ? "http://127.0.0.1:41736" : "";

  const fetchData = async (p: string) => {
    try {
      const res = await api[p as keyof typeof api]();
      const body = await json<any>(res);
      setData((d) => ({ ...d, [p]: body }));
    } catch (e) {
      notify("Failed to load " + p, "error");
    }
  };

  useEffect(() => {
    if (!authed) return;
    fetchData("health");
    fetchData("tools");
    fetchData("integrations");
    fetchData("processes");
    fetchData("projects");
    fetchData("approvals");
    fetchData("config");
    fetchData("logs");
  }, [authed]);

  const login = async () => {
    const res = await api.login();
    if (res.ok) {
      setAuthed(true);
      notify("Signed in");
    } else {
      notify("Login failed", "error");
    }
  };

  const logout = async () => {
    await api.logout();
    setAuthed(false);
    setPage("overview");
  };

  const IconMap: Record<string, any> = {
    overview: LayoutDashboard, tools: Terminal, integrations: Link, approvals: Shield,
    processes: Activity, projects: Folder, logs: BarChart3, settings: Settings,
    github: ExternalLink, diagnostics: Bug
  };

  return (
    <div className="dex-app">
      {!authed ? (
        <div className="dex-login">
          <div className="dex-card">
            <div className="dex-brand">DEX<span className="dex-accent"> MCP</span> <span className="dex-muted">Control Center</span></div>
            <h1>Sign in</h1>
            <p>Local dashboard authentication.</p>
            <button className="dex-btn dex-btn-primary" onClick={login}>
              <LogIn size={18} /> Continue
            </button>
          </div>
        </div>
      ) : (
        <div className="dex-shell">
          <aside className="dex-sidebar">
            <div className="dex-brand">
              <div className="dex-brand-text">DEX<span className="dex-accent"> MCP</span></div>
              <div className="dex-brand-sub">Control Center</div>
            </div>
            <nav className="dex-nav">
              {NAV.map((n) => {
                const active = page === n.id;
                const Icon = n.icon;
                return (
                  <button
                    key={n.id}
                    className={`dex-navitem ${active ? "dex-navitem-active" : ""}`}
                    onClick={() => setPage(n.id)}
                  >
                    <Icon size={16} />
                    {n.label}
                  </button>
                );
              })}
            </nav>
            <div className="dex-sidebar-footer">
              <button className="dex-btn dex-btn-outline" onClick={logout} style={{ width: "100%" }}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </aside>
          <main className="dex-main">
            <header className="dex-header">
              <h1 className="dex-page-title">{NAV.find((n) => n.id === page)!.label}</h1>
              <div className="dex-header-right">
                <span className="dex-badge">dex-mcp-server</span>
                <button className="dex-btn dex-btn-ghost" onClick={() => location.reload()}>
                  <RefreshCw size={16} />
                </button>
              </div>
            </header>
            {msg.text && (
              <div className={`dex-toast dex-toast-${msg.kind}`}>
                <Info size={16} /> {msg.text}
              </div>
            )}
            {renderPage()}
          </main>
        </div>
      )}
    </div>
  );

  function renderPage() {
    switch (page) {
      case "overview": return OverviewPage();
      case "tools": return ToolsPage();
      case "integrations": return IntegrationsPage();
      case "approvals": return ApprovalsPage();
      case "processes": return ProcessesPage();
      case "projects": return ProjectsPage();
      case "logs": return LogsPage();
      case "settings": return SettingsPage();
      case "github": return GithubPage();
      case "diagnostics": return DiagnosticsPage();
      default: return <div>Page not found</div>;
    }
  }

  function OverviewPage() {
    const h = data.health?.status ?? "—";
    const t = data.tools?.count ?? 0;
    const p = data.projects?.count ?? 0;
    const l = data.logs?.count ?? 0;
    const i = data.integrations?.count ?? 0;
    return (
      <div className="dex-grid">
        {statCard("Server", h, LayoutDashboard, h === "healthy" ? "ok" : "warn")}
        {statCard("Tools", t.toString(), Terminal, "ok")}
        {statCard("Integrations", i.toString(), Link, "ok")}
        {statCard("Processes", data.processes?.count ?? 0, Activity, "ok")}
        {statCard("Projects", p.toString(), Folder, "ok")}
        {statCard("Log entries", l.toString(), BarChart3, "ok")}
      </div>
    );
  }

  function statCard(title: string, value: string, Icon: any, kind: "ok" | "warn") {
    return (
      <div className="dex-card stat">
        <div className="dex-stat-icon" style={{ background: kind === "ok" ? "rgba(16,185,129,0.15)" : "rgba(245,158,11,0.15)" }}>
          <Icon size={18} style={{ color: kind === "ok" ? "#10b981" : "#f59e0b" }} />
        </div>
        <div className="dex-stat-body">
          <div className="dex-stat-value">{value}</div>
          <div className="dex-stat-label">{title}</div>
        </div>
      </div>
    );
  }

  function ToolsPage() {
    const tools = data.tools?.tools ?? [];
    const [q, setQ] = useState("");
    const filtered = tools.filter((t: any) => t.name.toLowerCase().includes(q.toLowerCase()) || t.description.toLowerCase().includes(q.toLowerCase()));
    return (
      <div className="dex-card">
        <div className="dex-page-actions">
          <input className="dex-input" placeholder="Search tools…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <table className="dex-table">
          <thead>
            <tr><th>Name</th><th>Category</th><th>Permission</th><th>Timeout</th><th>Approval</th><th>Destructive</th></tr>
          </thead>
          <tbody>
            {filtered.slice(0, 200).map((t: any) => (
              <tr key={t.name}>
                <td><code>{t.name}</code></td>
                                <td>{t.category}</td>
                <td><span className={`dex-pill ${t.permission}`}>{t.permission}</span></td>
                <td>{t.timeoutMs} ms</td>
                <td>{t.requiresApproval ? "Yes" : "No"}</td>
                <td>{t.destructive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="dex-muted">Showing {Math.min(filtered.length, 200)} of {filtered.length} tools</div>
      </div>
    );
  }

  function IntegrationsPage() {
    const ints = data.integrations?.integrations ?? [];
    return (
      <div className="dex-card">
        <table className="dex-table">
          <thead><tr><th>Name</th><th>Category</th><th>State</th><th>Connected</th><th>Error</th></tr></thead>
          <tbody>
            {ints.map((i: any) => (
              <tr key={i.id}>
                <td>{i.name}</td><td>{i.category}</td>
                <td><span className={`dex-pill ${i.state.toLowerCase()}`}>{i.state}</span></td>
                <td>{i.connected ? "Yes" : "No"}</td>
                <td>{i.error || "—"}</td>
              </tr>
            ))}
            {ints.length === 0 && <tr><td colSpan={5} className="dex-muted">No integrations detected yet.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  }

  function ApprovalsPage() {
    const ap = data.approvals?.approvals ?? [];
    return (
      <div className="dex-card">
        {ap.length === 0 ? (
          <div className="dex-empty">No pending approvals.</div>
        ) : (
          <table className="dex-table">
            <thead><tr><th>Operation</th><th>Created</th><th>Expires</th><th>Actions</th></tr></thead>
            <tbody>
              {ap.map((a: any) => (
                <tr key={a.id}>
                  <td>{a.operation}</td><td>{new Date(a.createdAt).toLocaleString()}</td>
                  <td>{new Date(a.expiresAt).toLocaleString()}</td>
                  <td>
                    <button className="dex-btn dex-btn-sm dex-btn-success" onClick={() => decide(a.id, "approved")}>Approve</button>
                    <button className="dex-btn dex-btn-sm dex-btn-danger" onClick={() => decide(a.id, "rejected")}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );

    async function decide(id: string, status: string) {
      const res = await fetch(BASE + "/api/approvals/" + id, { method: "POST", body: JSON.stringify({ status }) });
      if (res.ok) { notify("Approval " + status); fetchData("approvals"); }
    }
  }

  function ProcessesPage() {
    const procs = data.processes?.processes ?? [];
    return (
      <div className="dex-card">
        <div className="dex-page-actions">
          <button className="dex-btn dex-btn-sm dex-btn-ghost" onClick={() => fetchData("processes")}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        <table className="dex-table">
          <thead><tr><th>Name</th><th>PID</th><th>Status</th><th>Started</th><th>Exit code</th></tr></thead>
          <tbody>
            {procs.map((p: any) => (
              <tr key={p.id}>
                <td>{p.name}</td><td>{p.pid ?? "—"}</td>
                <td><span className={`dex-pill ${p.status}`}>{p.status}</span></td>
                <td>{p.startedAt ? new Date(p.startedAt).toLocaleString() : "—"}</td>
                <td>{p.exit_code ?? "—"}</td>
              </tr>
            ))}
            {procs.length === 0 && <tr><td colSpan={5} className="dex-muted">No managed processes.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  }

  function ProjectsPage() {
    const projs = data.projects?.projects ?? [];
    return (
      <div className="dex-card">
        <table className="dex-table">
          <thead><tr><th>Name</th><th>Path</th><th>Updated</th></tr></thead>
          <tbody>
            {projs.map((p: any) => (
              <tr key={p.id}>
                <td>{p.name}</td><td>{p.path}</td><td>{p.updatedAt ? new Date(p.updatedAt).toLocaleString() : "—"}</td>
              </tr>
            ))}
            {projs.length === 0 && <tr><td colSpan={3} className="dex-muted">No projects registered.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  }

  function LogsPage() {
    const logs = data.logs?.executions ?? [];
    return (
      <div className="dex-card">
        <table className="dex-table">
          <thead><tr><th>Tool</th><th>Success</th><th>Started</th><th>Duration</th><th>Error</th></tr></thead>
          <tbody>
            {logs.map((l: any) => (
              <tr key={l.id}>
                <td>{l.tool}</td><td>{l.success ? <span className="dex-pill ok">ok</span> : <span className="dex-pill err">fail</span>}</td>
                <td>{l.startedAt ? new Date(l.startedAt).toLocaleString() : "—"}</td>
                <td>{l.duration_ms ?? "—"} ms</td>
                <td>{l.error || "—"}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={5} className="dex-muted">No executions logged.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  }

  function SettingsPage() {
    const cfg = data.config ?? {};
    return (
      <div className="dex-card">
        <h2>Configuration</h2>
        <table className="dex-table">
          <tbody>
            <tr><td>Transport</td><td><code>{cfg.transport}</code></td></tr>
            <tr><td>Dashboard auth</td><td>{String(cfg.dashboard?.authEnabled)}</td></tr>
            <tr><td>Dashboard host:port</td><td>{cfg.dashboard?.host + ":" + cfg.dashboard?.port}</td></tr>
            <tr><td>Logging level</td><td>{cfg.logging?.level}</td></tr>
            <tr><td>HTTP enabled</td><td>{String(cfg.httpEnabled)}</td></tr>
            <tr><td>Workspaces</td><td>{(cfg.workspaces ?? []).map((w: any) => w.name + " (" + (w.read ? "R" : "") + (w.write ? "W" : "") + ")").join(", ") || "none"}</td></tr>
          </tbody>
        </table>
      </div>
    );
  }

  function GithubPage() {
    return (
      <div className="dex-card">
        <h2>GitHub</h2>
        <p className="dex-muted">Source: <a href="https://github.com/dandusnehith9-rgb/dex-mcp-server" className="dex-link">github.com/dandusnehith9-rgb/dex-mcp-server</a></p>
        <div className="dex-grid" style={{ gridTemplateColumns: "1fr" }}>
          <div className="dex-card" style={{ padding: 16 }}>
            <h3>Repository</h3>
            <p>dex-mcp-server — Public</p>
            <button className="dex-btn dex-btn-sm dex-btn-ghost" onClick={() => window.open("https://github.com/dandusnehith9-rgb/dex-mcp-server", "_blank")}>
              <ExternalLink size={16} /> Open on GitHub
            </button>
          </div>
        </div>
      </div>
    );
  }

  function DiagnosticsPage() {
    const h = data.health ?? {};
    return (
      <div className="dex-card">
        <h2>Diagnostics</h2>
        <div className="dex-page-actions">
          <button className="dex-btn dex-btn-primary" onClick={() => fetchData("health")}>
            <RefreshCw size={16} /> Run health check
          </button>
        </div>
        <table className="dex-table">
          <tbody>
            <tr><td>Status</td><td><span className={`dex-pill ${h.status}`}>{h.status}</span></td></tr>
            <tr><td>Database</td><td>{String(h.database)}</td></tr>
            <tr><td>Transport</td><td>{h.transport}</td></tr>
            <tr><td>Workspaces</td><td>{String(h.workspaces)}</td></tr>
            <tr><td>Checked</td><td>{h.timestamp}</td></tr>
          </tbody>
        </table>
        <div className="dex-muted">Diagnostics read from live backend API.</div>
      </div>
    );
  }
}
