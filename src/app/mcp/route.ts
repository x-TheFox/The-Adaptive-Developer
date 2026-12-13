import {
  handleMcpDelete,
  handleMcpGet,
  handleMcpOptions,
  handleMcpPost,
} from '@/lib/mcp/http-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  return handleMcpPost(request, '/mcp');
}

export async function GET(request: Request): Promise<Response> {
  return handleMcpGet(request, '/mcp');
}

export async function DELETE(request: Request): Promise<Response> {
  return handleMcpDelete(request, '/mcp');
}

export async function OPTIONS(): Promise<Response> {
  return handleMcpOptions();
}
