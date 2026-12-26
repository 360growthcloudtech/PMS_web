"use client"

import { createContext, useContext, useMemo, useSyncExternalStore } from "react"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { CURRENT_USERS, type BranchFilter } from "@/lib/data"
import { ROLE_LABELS } from "@/lib/format"
import { signedInId, subscribeToSession } from "@/lib/session"
import type { PortalKey, Role } from "@/lib/types"

export interface CurrentUser {
  id: string
  name: string
  subtitle: string
  branchId: BranchFilter
  role: Role | "patient"
}

const CurrentUserContext = createContext<CurrentUser | null>(null)
export const CurrentUserProvider = CurrentUserContext.Provider

export function useCurrentUser() {
  const user = useContext(CurrentUserContext)
  if (!user) throw new Error("useCurrentUser must be used within a PortalShell")
  return user
}

/** The person using this portal. The server cannot know who signed in to the clinic portal, so until the browser says, `known` is false and this is the super admin. */
export function usePortalUser(portalKey: PortalKey): { user: CurrentUser; known: boolean } {
  const signedIn = useSyncExternalStore(subscribeToSession, signedInId, () => null)
  const { staff } = useClinicSetup()
  const user = useMemo<CurrentUser>(() => {
    if (portalKey === "patient") return { ...CURRENT_USERS.patient, role: "patient" }
    const owner = CURRENT_USERS["super-admin"]
    const id = portalKey === "doctor" ? CURRENT_USERS.doctor.id : signedIn
    const person = staff.find((s) => s.id === id) ?? staff.find((s) => s.id === owner.id)!
    return {
      id: person.id,
      name: person.name,
      subtitle: person.id === owner.id ? owner.subtitle : person.speciality || ROLE_LABELS[person.role],
      branchId: person.role === "super_admin" || person.role === "admin" ? "all" : person.branchId,
      role: person.role,
    }
  }, [portalKey, signedIn, staff])
  return { user, known: portalKey !== "super-admin" || signedIn !== null }
}

/** Shown to everyone else on pages that list one doctor's own work. */
export function DoctorsOnly() {
  return <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">This page lists a doctor&apos;s own patients. Sign in as a doctor or the super admin to use it.</p>
}
