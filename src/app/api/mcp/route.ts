import {
  handleMcpDelete,
  handleMcpGet,
  handleMcpOptions,
  handleMcpPost,
} from '@/lib/mcp/http-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  return handleMcpPost(request, '/api/mcp');
}

export async function GET(request: Request): Promise<Response> {
  return handleMcpGet(request, '/api/mcp');
}

export async function DELETE(request: Request): Promise<Response> {
  return handleMcpDelete(request, '/api/mcp');
}

export async function OPTIONS(): Promise<Response> {
  return handleMcpOptions();
}
