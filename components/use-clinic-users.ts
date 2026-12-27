"use client"

import { useMemo, useSyncExternalStore } from "react"
import { USER_ROLES, type UserRole, type UserSetup } from "@/lib/user-access"
import type { Staff } from "@/lib/types"

// Places, roles and access of users. In memory only, like the other settings.
interface UserStore {
  roles: UserRole[]
  /** Staff id → what was set by hand. A user without an entry runs the branch they work in. */
  setups: Record<string, UserSetup>
}
let state: UserStore = { roles: USER_ROLES, setups: {} }
const listeners = new Set<() => void>()
function update(patch: Partial<UserStore>) {
  state = { ...state, ...patch }
  listeners.forEach((notify) => notify())
}
function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}
export const useClinicUsers = () => useSyncExternalStore(subscribe, () => state, () => state)

/** With the levels the role has now. */
export function setupOf(person: Staff, { roles, setups }: UserStore): UserSetup {
  const own = setups[person.id] ?? { place: { zones: [], branchIds: [person.branchId] }, roleId: USER_ROLES[0].id, levels: USER_ROLES[0].levels }
  return { ...own, levels: roles.find((r) => r.id === own.roleId)?.levels ?? own.levels }
}
export const saveSetup = (staffId: string, setup: UserSetup) => update({ setups: { ...state.setups, [staffId]: setup } })
export const saveRole = (role: UserRole) => update({ roles: state.roles.some((r) => r.id === role.id) ? state.roles.map((r) => (r.id === role.id ? role : r)) : [...state.roles, role] })

/** For places that list users: name of the role, or "Custom". */
export function useRoleName() {
  const users = useClinicUsers()
  return useMemo(() => (person: Staff) => users.roles.find((r) => r.id === setupOf(person, users).roleId)?.name ?? "Custom", [users])
}
