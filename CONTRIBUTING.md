# Contributing to DEX MCP Server

## Development setup

1. Clone the repository.
2. Install Node.js 20+ and npm.
3. Run `npm install` at the repo root.
4. Run `npm run build` to build backend, dashboard, and website.
5. Run `npm test` to execute the test suite.
6. Run `scripts\diagnose.bat` to verify the installation.

## Project structure

- `apps/server` — MCP backend (TypeScript)
- `apps/dashboard` — React + Vite control center
- `apps/website` — Astro documentation site (GitHub Pages)
- `packages/shared` — shared Zod schemas and types
- `integrations/` — application adapters
- `docs/` — technical documentation
- `scripts/` — Windows installer scripts
- `tests/` — Vitest test suites

## Coding standards

- Strict TypeScript; no unnecessary `any`
- Official MCP SDK and Zod for validation
- ESLint + Prettier
- No giant files, duplicate functions, unhandled promises, or unsafe shell construction
- No fake APIs, integrations, tools, tests, or deployments
- No hardcoded user-specific paths

## Testing

Tests use Vitest with temporary workspaces and mock unavailable applications.
Destructive tests never run against real user projects.

## Pull requests

Open a pull request on GitHub. Describe the change, how it was tested, and any
security implications. All CI checks must pass.

## Issues

Report bugs and feature requests via GitHub Issues. Include Windows version,
Node.js version, DEX version, the tool called, arguments, error output, and
sanitized logs. Never include secrets or personal paths.
