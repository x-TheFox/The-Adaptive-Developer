#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';

// Route any accidental console stdout calls to stderr before any module loads,
// preserving stdout exclusively for MCP JSON-RPC framing.
console.log = (...args: unknown[]) => console.error(...args);
console.info = (...args: unknown[]) => console.error(...args);
console.debug = (...args: unknown[]) => console.error(...args);

function loadEnvironment(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(process.cwd(), '.env.local'),
    resolve(scriptDir, '../.env.local'),
    resolve(process.cwd(), '.env'),
    resolve(scriptDir, '../.env'),
  ];

  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      loadDotenv({ path: envPath, quiet: true });
    }
  }
}

async function main(): Promise<void> {
  // Load .env.local BEFORE importing CMS/DB modules (src/lib/db/index.ts reads DATABASE_URL at module load time).
  loadEnvironment();

  const [{ StdioServerTransport }, { createPortfolioMcpServer }] = await Promise.all([
    import('@modelcontextprotocol/sdk/server/stdio.js'),
    import('../src/lib/mcp/server'),
  ]);

  const server = createPortfolioMcpServer();
  const transport = new StdioServerTransport();

  const shutdown = async (signal: string) => {
    console.error(`[portfolio-mcp] Received ${signal}, shutting down stdio server...`);
    await server.close().catch(() => undefined);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await server.connect(transport);
  console.error('[portfolio-mcp] Stdio MCP server ready.');
}

main().catch((error) => {
  console.error('[portfolio-mcp] Fatal stdio server error:', error);
  process.exit(1);
});
