"use client"

import { createContext, useContext, useMemo, useSyncExternalStore } from "react"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { setupOf, useClinicUsers } from "@/components/use-clinic-users"
import { filterName, OWNER, placeFilter, type BranchFilter } from "@/lib/data"
import { ROLE_LABELS } from "@/lib/format"
import { signedInId, subscribeToSession } from "@/lib/session"
import type { UserLevels } from "@/lib/user-access"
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

/** The person signed in. The server cannot know who that is, so until the browser says, `known` is false and this is the super admin. */
export function usePortalUser(): { user: CurrentUser; known: boolean } {
  const signedIn = useSyncExternalStore(subscribeToSession, signedInId, () => null)
  const { staff } = useClinicSetup()
  const users = useClinicUsers()
  const user = useMemo<CurrentUser>(() => {
    const person = staff.find((s) => s.id === signedIn) ?? staff.find((s) => s.id === OWNER.id)!
    const setup = person.role === "user" ? setupOf(person, users) : undefined
    const place = setup && placeFilter(setup.place)
    return {
      id: person.id,
      name: person.name,
      subtitle: person.id === OWNER.id ? OWNER.subtitle : place ? `User, ${filterName(place)}` : person.speciality || ROLE_LABELS[person.role],
      branchId: person.role === "super_admin" || person.role === "admin" ? "all" : (place ?? person.branchId),
      role: person.role,
      levels: setup?.levels,
    }
  }, [signedIn, staff, users])
  return { user, known: signedIn !== null }
}

/** Shown to everyone else on pages that list one doctor's own work. */
export function DoctorsOnly() {
  return <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">This page lists a doctor&apos;s own patients. Sign in as a doctor or the super admin to use it.</p>
}
