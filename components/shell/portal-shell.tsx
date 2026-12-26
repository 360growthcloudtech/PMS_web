"use client"

import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useMemo } from "react"
import { AppointmentStoreProvider } from "@/components/appointment-store"
import { BranchProvider } from "@/components/branch-context"
import { CurrentUserProvider, useCurrentUser, usePortalUser } from "@/components/current-user"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { SiteHeader } from "@/components/shell/site-header"
import { SubSidebar } from "@/components/shell/sub-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { portalFor, redirectFor } from "@/lib/navigation"
import type { PortalKey } from "@/lib/types"

/** Sends people away from pages that are not for them. There is no server yet, so this only tidies the screens; it protects nothing. */
function Allowed({ portalKey, children }: { portalKey: PortalKey; children: React.ReactNode }) {
  const router = useRouter()
  const elsewhere = redirectFor(portalKey, useCurrentUser().role, usePathname())
  useEffect(() => {
    if (elsewhere) router.replace(elsewhere)
  }, [elsewhere, router])
  return elsewhere ? null : children
}

export function PortalShell({ portalKey, children }: { portalKey: PortalKey; children: React.ReactNode }) {
  const { user, known } = usePortalUser(portalKey)
  const portal = useMemo(() => portalFor(portalKey, user.role), [portalKey, user.role])
  return (
    <CurrentUserProvider value={user}>
      {/* Keyed so that nothing chosen by one person stays for the next. */}
      <BranchProvider key={user.id} initialBranch={user.branchId} allowAll={portalKey === "super-admin"}>
        <AppointmentStoreProvider>
          {/* Hidden until the browser says who signed in, so a doctor never sees the admin's screens flash by. */}
          <SidebarProvider defaultOpen={false} className={known ? undefined : "invisible"} style={{ "--sidebar-width-icon": "4.25rem" } as React.CSSProperties}>
            <AppSidebar portal={portal} />
            <SidebarInset className="min-w-0">
              <SiteHeader portal={portal} />
              <div className="flex min-w-0 flex-1 max-lg:flex-col">
                <Suspense fallback={null}>
                  <SubSidebar portal={portal} />
                </Suspense>
                <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
                  <Suspense fallback={null}>
                    <Allowed portalKey={portalKey}>{children}</Allowed>
                  </Suspense>
                </div>
              </div>
            </SidebarInset>
          </SidebarProvider>
        </AppointmentStoreProvider>
      </BranchProvider>
    </CurrentUserProvider>
  )
}
