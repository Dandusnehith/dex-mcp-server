# DEX MCP Server

**Your AI. Your PC. Your development environment.**

A secure, modular TypeScript Model Context Protocol server for Windows AI developer automation, local development tools, and game development integrations.

**Creator:** Dandusnehith &bull; **Studio:** DS_DEX_DEV Studios &bull; **Version:** 0.1.0-dev

## What DEX is

DEX MCP Server is a local-first Model Context Protocol (MCP) server that connects AI coding agents (primary client: OpenCode) with secure Windows development resources. It exposes 121 `dex_`-prefixed tools across 30 feature groups plus advanced AI developer capabilities, all governed by a workspace allowlist and a human approval engine.

STDOUT is reserved for MCP protocol communication only; logs go to stderr and files.

## Core feature groups

1. System Intelligence — Windows version, CPU/GPU/RAM/disk, uptime, health
2. Process Manager — list/search/inspect/stop processes (approval for non-DEX)
3. Disk Explorer — drive inspection, directory size, large files, free space
4. Environment Intelligence — detect Node, npm, Python, pip, Git, CMake, VS, Java, Gradle, Rust, Blender, Unity, Unreal, Roblox
5. Windows Event Inspector — read-only Application/System/Security logs
6. File Reader — read with pagination, binary detection
7. File Writer — create/edit/append with overwrite protection
8. File Search — filename/content/code search with exclusions
9. Folder Manager — create/inspect/rename/list directories
10. File Operations — copy/move/rename/compare; delete via approval
11. Command Execution Engine — spawn, shell disabled, validated args, timeouts
12. Node.js Manager — versions, npm, package.json, scripts
13. Python Manager — versions, run files, requirements, packages
14. Git Engine — status/diff/log/branches/remotes; write ops need approval
15. Code Analyzer — TS/JS/Python/C++/Java/Lua/Luau/JSON/YAML/HTML/CSS
16. Project Builder — detect/run approved builds
17. Test Runner — detect/run tests, capture results
18. Package Inspector — dependencies, versions, outdated, duplicates
19. Project Memory — SQLite project memory (notes, decisions, bugs)
20. Task Manager — create/list/prioritize/complete tasks
21. Development Logger — record executions, builds, tests, errors
22. Application Detector — installed software, versions
23. Screenshot Capture — capture to approved directory, never transmitted
24. Clipboard Manager — read/write text with explicit permission
25. Blender Integration — detect, version, test MCP socket
26. Roblox Development — detect Studio, analyze Luau, Rojo projects
27. Minecraft Development — Fabric/Forge/NeoForge mod analysis
28. C++ Development — VS/MSVC/CMake, compile with approval
29. Local Server Manager — start/stop tracked dev servers
30. DEX Control Center — local dashboard (10 pages)

## Advanced capabilities

Project intelligence, project context, AI development workflow (documented, not autonomous),
project backup, configuration manager, health monitor, diagnostics, automatic documentation.

## Security

- Workspace allowlisting (default: %USERPROFILE%\OneDrive\Desktop)
- Directory traversal, symlink, and junction escape protection
- Command allowlisting, argument validation, timeouts, output limits
- Human approval engine for dangerous operations (AI cannot self-approve)
- Audit logging; no secrets stored in plaintext
- HTTP disabled by default; loopback-only, authenticated, CSRF, rate-limited when enabled

## Requirements

- Windows 11
- Node.js 20+ (tested with v26.13.1)
- npm, Git
- Optional: Python, CMake, Visual Studio, Java, Gradle, Rust, Blender, Unity, Unreal Engine, Roblox Studio

## Installation

Run `scripts\install.bat` (or `setup.ps1`) on Windows. It:
- Detects required tools and displays clear errors
- Installs dependencies, builds backend/dashboard/website, runs tests
- Creates data directories and configuration
- Detects and backs up existing OpenCode configuration (preserves existing entries)
- Registers DEX MCP Server and validates MCP initialization
- Never overwrites unrelated configuration or removes user data

## OpenCode setup

DEX registers itself in `%USERPROFILE%\.config\opencode\opencode.json` under
`mcp.servers["dex-mcp-server"]` using the real schema (`type: "local"`, `command`,
`environment`, `timeout`). Existing servers and providers are preserved. OpenCode
watches the config live.

## Dashboard

Local-only dashboard at `http://127.0.0.1:41736` (authentication required). Pages:
Overview, Tool Explorer, Integrations, Approval Center, Process Manager, Projects,
Logs, Settings, GitHub, Diagnostics.

## Publications

- Source: https://github.com/dandusnehith9-rgb/dex-mcp-server
- Website: https://dandusnehith9-rgb.github.io/dex-mcp-server/
- Releases: https://github.com/dandusnehith9-rgb/dex-mcp-server/releases

## License

No license has been authorized. The project is published without an explicit
open-source license. Public visibility does not automatically grant reuse rights.

## Support

See SUPPORT.md and GitHub Issues.
