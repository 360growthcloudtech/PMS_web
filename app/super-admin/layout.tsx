import type { Metadata } from "next"
import { PortalShell } from "@/components/shell/portal-shell"

export const metadata: Metadata = { title: { default: "Super Admin", template: "%s · Super Admin" } }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalShell portalKey="super-admin">{children}</PortalShell>
}
