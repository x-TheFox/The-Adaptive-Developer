import { NextResponse } from 'next/server';
import {
  parseJsonBody,
  parseUuid,
  requireAdminSession,
} from '@/lib/cms/route-helpers';
import { listMcpConnectors, revokeMcpConnectorById } from '@/lib/mcp/oauth';

export async function GET() {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const connectors = await listMcpConnectors();
    return NextResponse.json({ success: true, connectors });
  } catch (error) {
    console.error('Error listing MCP connectors:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load connected MCP apps' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const idCheck = parseUuid(parsedBody.body.id, 'connector ID');
    if (!idCheck.ok) return idCheck.response;

    const revoked = await revokeMcpConnectorById(idCheck.id);
    if (!revoked) {
      return NextResponse.json(
        { success: false, error: 'Connector token not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error revoking MCP connector:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to revoke MCP connector' },
      { status: 500 }
    );
  }
}
