"use client"

import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useMemo } from "react"
import { AppointmentStoreProvider } from "@/components/appointment-store"
import { LockScreen } from "@/components/auth/lock-screen"
import { BranchProvider } from "@/components/branch-context"
import { CurrentUserProvider, useCurrentUser, usePortalUser } from "@/components/current-user"
import { AreaPage, UserHome, NoAccess } from "@/components/modules/user-management/area-page"
import { AppSidebar } from "@/components/shell/app-sidebar"
import { SiteHeader } from "@/components/shell/site-header"
import { SubSidebar } from "@/components/shell/sub-sidebar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { getPatient, inFilter } from "@/lib/data"
import { HOME, pageFor } from "@/lib/user-access"
import { portalFor, redirectFor } from "@/lib/navigation"

/** Sends people away from pages that are not for them. There is no server yet, so this only tidies the screens; it protects nothing. */
function Allowed({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { role, levels, branchId } = useCurrentUser()
  const pathname = usePathname()
  const elsewhere = redirectFor(role, pathname)
  useEffect(() => {
    if (elsewhere) router.replace(elsewhere)
  }, [elsewhere, router])
  if (elsewhere) return null
  if (!levels) return children
  // A user gets as much of the page as their access allows.
  const page = pageFor(pathname, levels)
  if (page === "no") return <NoAccess />
  if (page !== "all") return <AreaPage area={page.area} level={page.level} />
  if (pathname === HOME && levels.reports === "none") return <UserHome levels={levels} />
  const patient = pathname.startsWith(`${HOME}/patients/`) ? getPatient(pathname.split("/")[3]) : undefined
  return patient && !inFilter(patient.branchId, branchId) ? <NoAccess /> : children
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const { user, known } = usePortalUser()
  const portal = useMemo(() => portalFor(user.role, user.levels), [user.role, user.levels])
  return (
    <CurrentUserProvider value={user}>
      <LockScreen />
      {/* Keyed so that nothing chosen by one person stays for the next. */}
      <BranchProvider key={user.levels ? `${user.id} ${user.branchId}` : user.id} initialBranch={user.branchId} home={user.levels && user.branchId}>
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
                    <Allowed>{children}</Allowed>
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
