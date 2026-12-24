"use client"

import { Suspense } from "react"
import { AppointmentStoreProvider } from "@/components/appointment-store"
import { BranchProvider } from "@/components/branch-context"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { SiteHeader } from "@/components/shell/site-header"
import { SubSidebar } from "@/components/shell/sub-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { CURRENT_USERS } from "@/lib/data"
import { PORTALS } from "@/lib/navigation"
import type { PortalKey } from "@/lib/types"

export function PortalShell({ portalKey, children }: { portalKey: PortalKey; children: React.ReactNode }) {
  const portal = PORTALS[portalKey]
  const user = CURRENT_USERS[portalKey]
  return (
    <BranchProvider initialBranch={user.branchId} allowAll={portalKey === "super-admin"}>
      <AppointmentStoreProvider>
        <SidebarProvider defaultOpen={false}>
          <AppSidebar portal={portal} />
          <SidebarInset className="min-w-0">
            <SiteHeader portal={portal} />
            <div className="flex min-w-0 flex-1 max-lg:flex-col">
              <Suspense fallback={null}>
                <SubSidebar portal={portal} />
              </Suspense>
              <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </AppointmentStoreProvider>
    </BranchProvider>
  )
}
