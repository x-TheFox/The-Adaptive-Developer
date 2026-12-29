import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { registerAllPortfolioTools } from './tools';
import { registerPortfolioResources } from './resources';

export const PORTFOLIO_MCP_SERVER_NAME = 'portfolio-mcp-server';
export const PORTFOLIO_MCP_SERVER_VERSION = '1.0.0';

/**
 * Create a configured McpServer instance shared across both Remote Streamable HTTP
 * (`/api/mcp`) and Local Stdio (`scripts/mcp-server.ts`) transports.
 * With `readOnly`, tools that change anything are not registered at all.
 */
export function createPortfolioMcpServer({ readOnly = false } = {}): McpServer {
  const server = new McpServer({
    name: PORTFOLIO_MCP_SERVER_NAME,
    version: PORTFOLIO_MCP_SERVER_VERSION,
  });

  if (readOnly) {
    const registerTool = server.registerTool.bind(server) as (...args: unknown[]) => unknown;
    server.registerTool = ((name: string, config: { annotations?: ToolAnnotations }, handler: unknown) =>
      config.annotations?.readOnlyHint ? registerTool(name, config, handler) : undefined) as typeof server.registerTool;
  }

  registerAllPortfolioTools(server);
  registerPortfolioResources(server);

  return server;
}
