# Portfolio MCP Server (`portfolio-mcp-server`)

The Adaptive Developer Portfolio exposes a **Dual-Transport Model Context Protocol (MCP)** server built on `@modelcontextprotocol/sdk` (`v1.32.2`) and validated end-to-end with Zod 4 schemas from [`src/lib/contracts/cms.ts`](../src/lib/contracts/cms.ts).

Both transports share the exact same server registry (`createPortfolioMcpServer()` in [`src/lib/mcp/server.ts`](../src/lib/mcp/server.ts)), exposing **44 tools** across all 10 CMS domains + 5 system automation tools, and **11 read-only `portfolio://*` resources**.

---

## Architecture & Transports

| Transport | Entrypoint | Session Mode | Auth Mechanism | Use Case |
|---|---|---|---|---|
| **Remote Streamable HTTP (Primary Connector)** | [`src/app/mcp/route.ts`](../src/app/mcp/route.ts) (`https://samadrian.pro/mcp`) & [`src/app/api/mcp/route.ts`](../src/app/api/mcp/route.ts) (`https://samadrian.pro/api/mcp`) | Stateless per-request (`WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })`) | **Dual Auth**: OAuth 2.1 + PKCE (`S256`) backed by Admin Studio credentials (`ADMIN_USERNAME` / `ADMIN_PASSWORD`), OR `Authorization: Bearer <MCP_API_KEY>` | Claude Custom Connectors, ChatGPT Connectors, Cursor, VS Code, Windsurf, MCP Inspector, CI/automation scripts |
| **Local Stdio** | [`scripts/mcp-server.ts`](../scripts/mcp-server.ts) (`npm run mcp` / `npx tsx scripts/mcp-server.ts`) | Single local process (`StdioServerTransport`) | Local filesystem `.env.local` credentials (`DATABASE_URL`, `NOTION_*`, `REVALIDATION_SECRET`) | Local authoring in Claude Desktop & Cursor without exposing HTTP endpoints |

### Shared Side Effects & Safety Guarantees

1. **Automatic Cache Revalidation & Audit Logging**: Every create, update, upsert, and delete mutation invokes `revalidatePortfolioPaths(..., 'mcp')` ([`src/lib/cms/revalidation.ts`](../src/lib/cms/revalidation.ts)).
   - Inside Next.js runtime (`/mcp` and `/api/mcp`), it calls `revalidatePath` directly and records an entry in `sync_log` with `source = 'mcp'`.
   - From Local Stdio (`scripts/mcp-server.ts`), it POSTs to `${NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro'}/api/notion/revalidate` using `REVALIDATION_SECRET` and records `source = 'mcp'` in `sync_log`.
2. **Explicit Deletion Confirmation**: All 7 `*_delete` tools require `confirm: true` (`z.literal(true)`) alongside a valid UUID (`id`), rejecting unconfirmed or `confirm: false` calls before any database or Notion call runs.
3. **Partial Update Field Preservation**: All `*_update` tools unwrap Zod `.default(...)` wrappers via `createPatchSchema()` in [`src/lib/mcp/helpers.ts`](../src/lib/mcp/helpers.ts), ensuring omitted fields remain `undefined` and never overwrite existing database columns.
4. **Zero-PII Analytics**: `system_get_analytics` and `portfolio://analytics` delegate strictly to `getAnalyticsSummary()` and validate output against `AnalyticsSummarySchema` — never exposing visitor `fingerprintHash` or raw `behavior_logs`.

---

## Authentication & Security Model

### Remote Streamable HTTP (`/mcp` and `/api/mcp`)

Every `POST`, `GET`, and `DELETE` request accepts **either**:

1. **OAuth 2.1 + PKCE (`Authorization: Bearer mcp_at_...`)**:
   - Unauthenticated requests fail closed with HTTP `401 Unauthorized` and RFC 9728 discovery header:
     `WWW-Authenticate: Bearer realm="portfolio-mcp", resource_metadata="<origin>/.well-known/oauth-protected-resource/mcp", scope="portfolio:admin"`
   - Metadata endpoints:
     - RFC 9728 Protected Resource Metadata: `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-protected-resource/api/mcp`, `/.well-known/oauth-protected-resource`
     - RFC 8414 Authorization Server Metadata: `/.well-known/oauth-authorization-server` (plus `/.well-known/openid-configuration` fallback)
   - Client onboarding: Supports **RFC 7591 Dynamic Client Registration** (`POST /api/oauth/register`) AND **HTTPS Client ID Metadata Documents (CIMD)**.
   - Owner authorization (`/oauth/authorize`): Uses your existing Admin Studio login (`ADMIN_USERNAME` + `ADMIN_PASSWORD`, or existing signed `admin_session` cookie) with mandatory PKCE `S256`. Issued tokens are revocable anytime in `/admin/mcp`.
2. **Static Bearer Key (`Authorization: Bearer <MCP_API_KEY>`)**:
   - Checked in constant time via SHA-256 + `crypto.timingSafeEqual` ([`src/lib/auth/api-key.ts`](../src/lib/auth/api-key.ts)).
- Missing, malformed, or mismatched Bearer tokens (or an unset `MCP_API_KEY` when using static key auth) immediately fail closed with HTTP `401 Unauthorized` and a JSON-RPC 2.0 error payload:
  ```json
  {
    "jsonrpc": "2.0",
    "error": {
      "code": -32001,
      "message": "Unauthorized: Provide a valid OAuth Bearer token or MCP_API_KEY"
    },
    "id": null
  }
  ```
- **HTTP Methods**:
  - `POST`: Executes MCP JSON-RPC requests (`initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`) on a fresh stateless `McpServer` + `WebStandardStreamableHTTPServerTransport` instance. Requires `Content-Type: application/json` and `Accept: application/json, text/event-stream`.
  - `GET`: Returns HTTP `405 Method Not Allowed` (`Allow: POST, DELETE, OPTIONS`) per the MCP Streamable HTTP specification for stateless servers (avoids holding long-lived idle SSE streams open on serverless functions).
  - `DELETE`: Delegated cleanly to the stateless transport (returns `200`).
  - `OPTIONS`: Returns `204 No Content` with CORS headers allowing external MCP connectors/inspectors (safe because cookie auth is never accepted on `/mcp`).

### Local Stdio (`scripts/mcp-server.ts`)

- Loads `.env.local` (then `.env` fallback) using `dotenv` with `{ quiet: true }` **before** dynamically importing `createPortfolioMcpServer()` so `DATABASE_URL` is available at module evaluation time and `dotenv@17` emits zero stdout banners.
- Redirects `console.log`, `console.info`, and `console.debug` to `console.error` so `stdout` carries exclusively newline-delimited JSON-RPC messages.

---

## Client Configuration (`mcp.json` & OAuth Connectors)

### 0. One-Click App Connectors (Claude.ai, ChatGPT, Cursor OAuth, VS Code)

1. Paste **`https://samadrian.pro/mcp`** as the connector URL.
2. When prompted to sign in, enter your **Admin Studio** credentials (`ADMIN_USERNAME` / `ADMIN_PASSWORD`) at `/oauth/authorize` and click **Sign In & Authorize App**.
3. Manage or revoke connected apps anytime in **`https://samadrian.pro/admin/mcp`**.

### 1. Cursor — Remote Streamable HTTP (Production)

Add to `.cursor/mcp.json` (project-scoped) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "portfolio-remote": {
      "url": "https://samadrian.pro/mcp"
    }
  }
}
```

Or with a static API key header instead of OAuth:

```json
{
  "mcpServers": {
    "portfolio-remote": {
      "url": "https://samadrian.pro/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_MCP_API_KEY"
      }
    }
  }
}
```

For local Next.js development (`npm run dev`), replace the URL with `http://localhost:3000/mcp`.

### 2. Cursor — Local Stdio

> **Note:** When invoking via `npm`, pass `--silent` (`npm --silent run mcp`) or run `npx -y tsx scripts/mcp-server.ts` directly so `npm`'s startup banner (`> adaptive-developer@0.1.0 mcp`) is not emitted to `stdout`.

```json
{
  "mcpServers": {
    "portfolio-local": {
      "command": "npx",
      "args": [
        "-y",
        "tsx",
        "/absolute/path/to/The-Adaptive-Developer/scripts/mcp-server.ts"
      ],
      "cwd": "/absolute/path/to/The-Adaptive-Developer"
    }
  }
}
```

Or using the package script with `--silent`:

```json
{
  "mcpServers": {
    "portfolio-local": {
      "command": "npm",
      "args": [
        "--silent",
        "--prefix",
        "/absolute/path/to/The-Adaptive-Developer",
        "run",
        "mcp"
      ]
    }
  }
}
```

### 3. Claude Desktop — Local Stdio

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "portfolio-local": {
      "command": "npx",
      "args": [
        "-y",
        "tsx",
        "/absolute/path/to/The-Adaptive-Developer/scripts/mcp-server.ts"
      ],
      "cwd": "/absolute/path/to/The-Adaptive-Developer"
    }
  }
}
```

### 4. Claude Desktop — Remote Streamable HTTP (via `mcp-remote`)

If your Claude Desktop version does not yet support native Streamable HTTP URLs in `claude_desktop_config.json`, bridge it with `mcp-remote`:

```json
{
  "mcpServers": {
    "portfolio-remote": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://samadrian.pro/api/mcp",
        "--header",
        "Authorization: Bearer ${MCP_API_KEY}"
      ],
      "env": {
        "MCP_API_KEY": "YOUR_MCP_API_KEY"
      }
    }
  }
}
```

---

## Tool Reference (44 Tools)

### Profile & About (4 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `profile_get` | `true / false / true / false` | `{}` | Fetch owner profile (falls back to clean defaults if DB unconfigured). |
| `profile_update` | `false / false / true / false` | Partial `ProfileInputSchema` | Partially update profile fields; revalidates `/`. |
| `about_get` | `true / false / true / false` | `{}` | Fetch About section copy, highlights, and `showTimeline`. |
| `about_update` | `false / false / true / false` | Partial `AboutInputSchema` | Partially update About section; revalidates `/`. |

### Hero Content (3 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `hero_list` | `true / false / true / false` | `{}` | Fetch hero configs for all 6 personas (`recruiter`, `engineer`, `designer`, `cto`, `gamer`, `curious`). |
| `hero_get` | `true / false / true / false` | `{ persona }` | Fetch hero content for a single persona. |
| `hero_upsert` | `false / false / true / false` | `HeroContentInputSchema` | Insert or update hero copy, CTAs, accent, and `showStats` for `persona`; revalidates `/`. |

### Projects (5 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `projects_list` | `true / false / true / false` | `{ status?, category?, featured?, includeMerged?, limit?, offset? }` | Paginated Postgres CMS projects (or merged Postgres+Notion published feed when `includeMerged: true`). |
| `projects_get` | `true / false / true / false` | `{ id?, slug? }` | Fetch a project by UUID or slug (falls back to Notion by slug). |
| `projects_create` | `false / false / false / false` | `ProjectInputSchema` | Create project in Postgres; revalidates `/`, `/projects`, `/projects/<slug>`, `/now`. |
| `projects_update` | `false / false / true / false` | `{ id }` + partial `ProjectInputSchema` | Partial update by UUID; revalidates `/`, `/projects`, `/projects/<slug>`, `/now`. |
| `projects_delete` | `false / true / true / true` | `{ id, confirm: true }` | Delete from Postgres & archive in Notion if linked; revalidates `/`, `/projects`, `/projects/[slug]`, `/now`. |

### Experience (5 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `experience_list` | `true / false / true / false` | `{ currentOnly?, limit?, offset? }` | Ordered work history entries with optional `currentOnly` filter. |
| `experience_get` | `true / false / true / false` | `{ id?, slug? }` | Fetch a single experience entry by UUID or slug. |
| `experience_create` | `false / false / false / false` | `ExperienceInputSchema` (without `id`, optional `slug`, `featured`) | Create experience entry; revalidates `/`. |
| `experience_update` | `false / false / true / false` | `{ id }` + partial experience fields | Partial update by UUID; revalidates `/`. |
| `experience_delete` | `false / true / true / false` | `{ id, confirm: true }` | Delete experience entry; revalidates `/`. |

### Skills (4 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `skills_list` | `true / false / true / false` | `{ category?, persona?, limit?, offset? }` | List skills filtered optionally by category or persona/global visibility. |
| `skills_create` | `false / false / false / false` | `SkillInputSchema` | Create skill entry; revalidates `/`. |
| `skills_update` | `false / false / true / false` | `{ id }` + partial `SkillInputSchema` | Partial update by UUID; revalidates `/`. |
| `skills_delete` | `false / true / true / false` | `{ id, confirm: true }` | Verify existence and delete skill; revalidates `/`. |

### Certificates (4 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `certificates_list` | `true / false / true / false` | `{ featured?, limit?, offset? }` | List certificates ordered by `sortOrder`. |
| `certificates_create` | `false / false / false / false` | `CertificateInputSchema` | Create certificate entry; revalidates `/`. |
| `certificates_update` | `false / false / true / false` | `{ id }` + partial `CertificateInputSchema` | Partial update by UUID; revalidates `/`. |
| `certificates_delete` | `false / true / true / false` | `{ id, confirm: true }` | Verify existence and delete certificate; revalidates `/`. |

### Case Studies (5 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `case_studies_list` | `true / false / true / false` | `{ industry?, type?, featured?, includeMerged?, limit?, offset? }` | List Postgres CMS case studies or merged Postgres+Notion feed. |
| `case_studies_get` | `true / false / true / false` | `{ id?, slug? }` | Fetch a case study by UUID or slug (Notion fallback on slug). |
| `case_studies_create` | `false / false / false / true` | `CaseStudyInputSchema` | Create case study in Postgres & sync to Notion if configured; revalidates `/`, `/case-studies`, `/case-studies/<slug>`. |
| `case_studies_update` | `false / false / true / true` | `{ id }` + partial `CaseStudyInputSchema` | Partial update in Postgres & Notion; revalidates `/`, `/case-studies`, `/case-studies/<slug>`. |
| `case_studies_delete` | `false / true / true / true` | `{ id, confirm: true }` | Delete from Postgres & archive Notion page; revalidates `/`, `/case-studies`, `/case-studies/[slug]`. |

### Architecture Docs (5 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `architecture_list` | `true / false / true / false` | `{ type?, featured?, includeMerged?, limit?, offset? }` | List Postgres CMS architecture docs or merged Postgres+Notion feed. |
| `architecture_get` | `true / false / true / false` | `{ id?, slug? }` | Fetch an architecture doc by UUID or slug (Notion fallback on slug). |
| `architecture_create` | `false / false / false / true` | `ArchitectureDocInputSchema` | Create architecture doc in Postgres & Notion if configured; revalidates `/`, `/architecture`, `/architecture/<slug>`. |
| `architecture_update` | `false / false / true / true` | `{ id }` + partial `ArchitectureDocInputSchema` | Partial update in Postgres & Notion; revalidates `/`, `/architecture`, `/architecture/<slug>`. |
| `architecture_delete` | `false / true / true / true` | `{ id, confirm: true }` | Delete from Postgres & archive Notion page; revalidates `/`, `/architecture`, `/architecture/[slug]`. |

### Now Page (4 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `now_list` | `true / false / true / false` | `{ status?, category?, includeMerged?, limit?, offset? }` | List Postgres `now_pages` or live merged `/now` sections (`includeMerged: true`). |
| `now_create` | `false / false / false / false` | `NowPageInputSchema` | Create `/now` item; revalidates `/now`, `/`. |
| `now_update` | `false / false / true / false` | `{ id }` + partial `NowPageInputSchema` | Partial update by UUID; revalidates `/now`, `/`. |
| `now_delete` | `false / true / true / true` | `{ id, confirm: true }` | Delete from Postgres & archive Notion page if linked; revalidates `/now`, `/`. |

### System Automation (5 Tools)

| Tool | Annotations (`R/D/I/O`*) | Input | Behavior & Revalidation |
|---|---|---|---|
| `system_sync_notion` | `false / false / true / true` | `{ revalidate?: boolean }` | Sync unsynced local case studies & architecture docs to Notion, optionally revalidate all portfolio routes, and log to `sync_log`. |
| `system_revalidate_cache` | `false / false / true / true` | `{ paths?: string[] }` | Call `revalidatePortfolioPaths(paths, 'mcp')` (defaults to all public portfolio paths) and log to `sync_log`. |
| `system_get_analytics` | `true / false / true / false` | `{ windowDays?: number }` | Return anonymized `AnalyticsSummary` (session counts, consent split, 6-persona distribution, top hovered keywords, device breakdown). Zero PII. |
| `system_health_check` | `true / false / true / true` | `{ probeExternal?: boolean }` | Check Neon Postgres connectivity/latency and boolean env configuration status (no secret values exposed). Optionally probes Notion API. |
| `system_get_sync_logs` | `true / false / true / false` | `{ source?, status?, limit? }` | Retrieve recent `sync_log` audit entries ordered newest first. |

*\*Annotation columns: `readOnlyHint / destructiveHint / idempotentHint / openWorldHint`.*

---

## Resource Reference (11 Read-Only Resources)

All resources return `application/json`:

| URI | Name | Description |
|---|---|---|
| `portfolio://profile` | `portfolio-profile` | Portfolio owner identity, bio, resume/avatar URLs, social links, and availability. |
| `portfolio://about` | `portfolio-about` | About section title, markdown content, highlights, and timeline toggle. |
| `portfolio://heroes` | `portfolio-heroes` | Adaptive hero content map across all 6 personas. |
| `portfolio://projects` | `portfolio-projects` | Postgres CMS project records + merged published Notion/Postgres projects. |
| `portfolio://experiences` | `portfolio-experiences` | Ordered work history entries. |
| `portfolio://skills` | `portfolio-skills` | Technical & creative skills with levels and persona visibility. |
| `portfolio://certificates` | `portfolio-certificates` | Verified certifications and credentials. |
| `portfolio://case-studies` | `portfolio-case-studies` | Postgres CMS case studies + merged published case studies. |
| `portfolio://architecture` | `portfolio-architecture` | Postgres CMS architecture docs + merged published architecture docs. |
| `portfolio://now` | `portfolio-now` | Postgres `now_pages` records + live merged `/now` sections. |
| `portfolio://analytics` | `portfolio-analytics` | Strictly anonymized 30-day `AnalyticsSummary` (zero PII). |

---

## Verification & Smoke Testing

### 1. Remote Streamable HTTP (`curl`)

```bash
# 1. Verify unauthorized requests return 401
curl -i -X POST https://samadrian.pro/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# 2. Initialize & list tools with MCP_API_KEY
curl -s -X POST https://samadrian.pro/api/mcp \
  -H "Authorization: Bearer $MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'
```

### 2. Local Stdio (`npx tsx` / `npm --silent run mcp`)

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"stdio-check","version":"1.0.0"}}}\n{"jsonrpc":"2.0","method":"notifications/initialized"}\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n' | npm --silent run mcp
```

### 3. MCP Inspector

```bash
npx @modelcontextprotocol/inspector npx -y tsx scripts/mcp-server.ts
```
