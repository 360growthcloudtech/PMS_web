import type { Metadata } from "next"
import { PortalShell } from "@/components/shell/portal-shell"

export const metadata: Metadata = { title: { default: "Doctor Portal", template: "%s · Doctor Portal" } }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalShell portalKey="doctor">{children}</PortalShell>
}
