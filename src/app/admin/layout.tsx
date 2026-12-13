import './admin.css';
import { AdminLayoutClient } from './layout-client';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Auth gating is handled by src/proxy.ts and API 401 checks (avoid redirect loops on /admin/login).
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
