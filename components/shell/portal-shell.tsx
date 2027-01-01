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
import { SubHeader } from "@/components/shell/sub-header"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { getPatient, inFilter } from "@/lib/data"
import { viewAs } from "@/lib/session"
import { HOME, pageFor } from "@/lib/user-access"
import { portalFor, redirectFor } from "@/lib/navigation"

/** Sends people away from pages that are not for them. This only tidies the screens; what protects the data is the backend. */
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
  const router = useRouter()
  const { user, known, signedOut, isViewed } = usePortalUser()
  useEffect(() => {
    if (signedOut) router.replace("/")
  }, [signedOut, router])
  const portal = useMemo(() => portalFor(user.role, user.levels), [user.role, user.levels])
  return (
    <CurrentUserProvider value={user}>
      <LockScreen />
      {isViewed && (
        <div role="status" className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-full bg-foreground py-2 pr-2 pl-5 text-sm text-background shadow-lg">
          You see the screens of {user.name}
          <Button size="sm" variant="secondary" className="rounded-full" onClick={() => viewAs(null)}>
            Back to mine
          </Button>
        </div>
      )}
      {/* Keyed so that nothing chosen by one person stays for the next. */}
      <BranchProvider key={`${known} ${user.id} ${user.levels ? user.branchId : ""}`} initialBranch={user.branchId} home={user.levels && user.branchId}>
        <AppointmentStoreProvider>
          {/* Hidden until the browser says who signed in, so a doctor never sees the admin's screens flash by. */}
          <SidebarProvider defaultOpen={false} className={known ? undefined : "invisible"} style={{ "--sidebar-width-icon": "4.25rem" } as React.CSSProperties}>
            <AppSidebar portal={portal} />
            <SidebarInset className="min-w-0">
              <SiteHeader portal={portal} />
              {/* --sub-header: the height that pages of exactly one screen leave for it. */}
              <div className="flex min-w-0 flex-1 flex-col has-data-[slot=sub-header]:[--sub-header:3.5rem]">
                <Suspense fallback={null}>
                  <SubHeader portal={portal} />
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
