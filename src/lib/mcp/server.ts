import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerAllPortfolioTools } from './tools';
import { registerPortfolioResources } from './resources';

export const PORTFOLIO_MCP_SERVER_NAME = 'portfolio-mcp-server';
export const PORTFOLIO_MCP_SERVER_VERSION = '1.0.0';

/**
 * Create a configured McpServer instance shared across both Remote Streamable HTTP
 * (`/api/mcp`) and Local Stdio (`scripts/mcp-server.ts`) transports.
 */
export function createPortfolioMcpServer(): McpServer {
  const server = new McpServer({
    name: PORTFOLIO_MCP_SERVER_NAME,
    version: PORTFOLIO_MCP_SERVER_VERSION,
  });

  registerAllPortfolioTools(server);
  registerPortfolioResources(server);

  return server;
}
