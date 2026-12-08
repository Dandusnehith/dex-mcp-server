# Security — DEX MCP Server

## Threat model

DEX is a local-first MCP server that gives an AI coding agent powerful access to
approved Windows development resources. The threat model assumes the connected AI
agent may be compromised or malicious; therefore DEX enforces strict boundaries
and requires human approval for dangerous operations. DEX never elevates
privileges automatically and never exposes its management API to a public network.

## Permissions

- READ — read approved workspace information
- WRITE — create/modify files in approved writable workspaces
- EXECUTE — run approved executables and dev tasks
- INSTALL — install packages after human approval
- GIT_WRITE — modify Git state after approval
- PROCESS_CONTROL — manage DEX processes; approval to terminate others
- ADMINISTRATIVE — unavailable by default; never auto-elevates

## Workspace model

Default workspace: `%USERPROFILE%\OneDrive\Desktop`. Users may add workspaces.
Authorization uses realpath/resolved-path checks (not string-prefix comparison)
and rejects directory traversal, symlink, and Windows junction escapes before
every filesystem operation. Paths are rechecked before each operation.

## Approval system

Dangerous operations require human approval via the authenticated local
dashboard (or another genuine human-controlled interface):

1. A pending operation is created with full proposed action details
2. Target files, directories, executables, arguments, and working directory are shown
3. The operation receives a unique ID and TTL
4. A human approves or rejects it
5. Approval is bound to the exact operation details; modified/expired requests are rejected
6. The decision is recorded immutably; only the exact approved operation executes
7. The AI cannot approve its own dangerous operation by calling another MCP tool

## HTTP security

Streamable HTTP is disabled by default. When enabled:
- Bound to 127.0.0.1 only
- Authenticated, origin-restricted, rate-limited, input-validated, session-protected
- HttpOnly/SameSite cookies, CSRF defenses, strict origin checking
- No unrestricted CORS; safe API error responses
- Never starts an unauthenticated PC-control server

## Data security

- No authentication tokens or passwords stored in plaintext
- User data (database, logs, backups) kept outside published source directories
- No secrets in frontend JavaScript or localStorage
- Screenshots and clipboard are never transmitted externally

## Reporting vulnerabilities

See SUPPORT.md. Do not post tokens, passwords, or personal data in issues.
