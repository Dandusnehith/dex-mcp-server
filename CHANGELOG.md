# Changelog — DEX MCP Server

All entries document actual changes. No release history is invented.

## [0.1.0-dev] — Initial functional development release

### Added
- MCP server backend (TypeScript, @modelcontextprotocol/sdk 1.32.2)
  - MCP initialization, tool registration/discovery/execution
  - Resource registration (8 dex:// resources)
  - Prompt registration (15 structured prompts)
  - STDIO transport (primary); optional Streamable HTTP (disabled by default)
  - Graceful shutdown (SIGINT/SIGTERM), uncaught-exception handling
  - No output to stdout; logs to stderr and rotating log files
- 121 `dex_`-prefixed tools across 30 feature groups plus advanced capabilities
  - System intelligence, process manager, disk explorer, environment intelligence
  - Windows event inspector, file reader/writer/search, folder manager, file operations
  - Command execution engine (spawn, shell disabled, timeouts, output limits)
  - Node.js manager, Python manager, Git engine
  - Code analyzer, project builder, test runner, package inspector
  - Project memory (SQLite), task manager, development logger, application detector
  - Screenshot capture, clipboard manager
  - Blender, Roblox, Minecraft, C++ integrations (detectors; honest availability)
  - Local server manager, DEX Control Center tools
  - Project intelligence, project context, AI development workflow
  - Project backup, configuration manager, health monitor, diagnostics
- Security subsystem
  - Workspace allowlisting, traversal/junction/symlink escape protection
  - Command allowlisting, argument validation, timeouts, output limits
  - Human approval engine for dangerous operations (bound to exact action details)
  - Audit logging (never stores tokens/passwords in plaintext)
  - HTTP disabled by default; loopback-only, authenticated, CSRF, rate-limited
- SQLite database (better-sqlite3)
  - Migrations, prepared statements, transactions, integrity checks, backup/restore
  - Tables: projects, tasks, project_memory, activity_logs, execution_history,
    build_history, test_history, managed_processes, integrations, pending_approvals,
    audit_events, configuration_metadata, backup_metadata
- Integrations with honest availability reporting (OpenCode, Blender, Roblox,
  Minecraft, Visual Studio, CMake, Python, Node.js, Git)
- DEX Control Center dashboard (React + Vite) with real HTTP API, authentication,
  sessions, CSRF, rate limiting; 10 pages
- config/default.json + user config (.dex-mcp.local.json outside source tree)
- Zod configuration schema; invalid config fails with useful error message
- Windows installer scripts (install.bat, start.bat, stop.bat, build.bat,
  test.bat, diagnose.bat, update.bat, uninstall.bat, setup.ps1)
- OpenCode registration (preserves existing servers/providers; backup before modify)
- GitHub Actions CI/CD (ci.yml, deploy-pages.yml, release.yml)
- Astro documentation website (GitHub Pages, base /dex-mcp-server/)
- Technical documentation (docs/), README, SECURITY, CONTRIBUTING, CODE_OF_CONDUCT, SUPPORT

### Security
- Default workspace: %USERPROFILE%\OneDrive\Desktop
- Destructive operations require human approval via the dashboard
- AI cannot approve its own dangerous operations

### Known limitations
- Blender, Roblox Studio, Minecraft, Visual Studio, CMake, Java, Gradle, Rust:
  detectors implemented; live connections not yet tested on all machines
- HTTP transport disabled by default
