import type { Metadata } from "next"
import { PortalShell } from "@/components/shell/portal-shell"

export const metadata: Metadata = { title: { default: "Patient Portal", template: "%s · Patient Portal" } }

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalShell portalKey="patient">{children}</PortalShell>
}
