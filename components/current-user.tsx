"use client"

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react"
import { addSignedIn, useClinicSetup } from "@/components/use-clinic-setup"
import { setupOf, useClinicUsers } from "@/components/use-clinic-users"
import { filterName, OWNER, placeFilter, type BranchFilter } from "@/lib/data"
import { currentLogin, staffIdOf, subscribeToSession, viewedId } from "@/lib/session"
import { levelsFrom, type UserLevels } from "@/lib/user-access"
import type { Role } from "@/lib/types"

export interface CurrentUser {
  id: string
  name: string
  subtitle: string
  branchId: BranchFilter
  role: Role
  /** What a user may see and do. Missing for everyone else. */
  levels?: UserLevels
}

const CurrentUserContext = createContext<CurrentUser | null>(null)
export const CurrentUserProvider = CurrentUserContext.Provider

export function useCurrentUser() {
  const user = useContext(CurrentUserContext)
  if (!user) throw new Error("useCurrentUser must be used within a PortalShell")
  return user
}

/** The person signed in. The web server cannot know who that is, so until the browser says, `known` is false and this is a sample person. */
export function usePortalUser(): { user: CurrentUser; known: boolean; signedOut: boolean; isViewed: boolean } {
  const me = useSyncExternalStore(subscribeToSession, currentLogin, () => undefined)
  const { staff, signedIn } = useClinicSetup()
  useEffect(() => {
    if (me) addSignedIn(me)
  }, [me])
  const known = !!me && signedIn === me.staffId
  const person = staff.find((s) => s.id === (known ? staffIdOf(me) : OWNER.id))!
  const viewed = useSyncExternalStore(subscribeToSession, viewedId, () => null)
  const shown = (me?.isSuperAdmin && staff.find((s) => s.id === viewed)) || null
  const users = useClinicUsers()
  const user = useMemo<CurrentUser>(() => {
    if (shown) {
      const { place, levels } = setupOf(shown, users)
      const branchId = placeFilter(place)
      return { id: shown.id, name: shown.name, subtitle: `User, ${filterName(branchId)}`, branchId, role: shown.role, levels }
    }
    const { id, name, role, branchId } = person
    return {
      id,
      name: me?.name ?? name,
      subtitle: me && !me.isSuperAdmin ? me.clinicName : "Super admin",
      branchId: role === "super_admin" ? "all" : branchId,
      role,
      levels: me && role === "user" ? levelsFrom(me.levels) : undefined,
    }
  }, [shown, users, person, me])
  return { user, known, signedOut: me === null, isViewed: !!shown }
}

/** Shown to everyone else on pages that list one doctor's own work. */
export function DoctorsOnly() {
  return <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">This page lists a doctor&apos;s own patients. Sign in as a doctor or the super admin to use it.</p>
}
