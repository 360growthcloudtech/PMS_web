"use client"

import * as React from "react"
import { branches as seedBranches, rooms as seedRooms, type BranchFilter } from "@/lib/data"
import type { Branch, Room } from "@/lib/types"

interface BranchContextValue {
  branch: BranchFilter
  setBranch: (branch: BranchFilter) => void
  /** Whether the "All branches" option is available (group-level users). */
  allowAll: boolean
  /** Branch master, editable for the POC session. */
  branchList: Branch[]
  addBranch: (b: Omit<Branch, "id">) => Branch
  updateBranch: (id: string, patch: Partial<Branch>) => void
  roomList: Room[]
  addRoom: (r: Omit<Room, "id">) => void
  updateRoom: (id: string, patch: Partial<Room>) => void
  removeRoom: (id: string) => void
}

const BranchContext = React.createContext<BranchContextValue | null>(null)

export function BranchProvider({
  initialBranch,
  allowAll,
  children,
}: {
  initialBranch: BranchFilter
  allowAll: boolean
  children: React.ReactNode
}) {
  const [branch, setBranch] = React.useState<BranchFilter>(initialBranch)
  const [branchList, setBranchList] = React.useState<Branch[]>(seedBranches)
  const [roomList, setRoomList] = React.useState<Room[]>(seedRooms)

  const value = React.useMemo<BranchContextValue>(
    () => ({
      branch,
      setBranch,
      allowAll,
      branchList,
      addBranch: (draft) => {
        const created = { ...draft, id: `BR-${draft.code}` }
        setBranchList((list) => [...list, created])
        return created
      },
      updateBranch: (id, patch) => setBranchList((list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b))),
      roomList,
      addRoom: (draft) =>
        setRoomList((list) => {
          const code = branchList.find((b) => b.id === draft.branchId)?.code ?? "NEW"
          const n = list.filter((r) => r.branchId === draft.branchId).length + 1
          return [...list, { ...draft, id: `RM-${code}-${n}-${list.length}` }]
        }),
      updateRoom: (id, patch) => setRoomList((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r))),
      removeRoom: (id) => setRoomList((list) => list.filter((r) => r.id !== id)),
    }),
    [branch, allowAll, branchList, roomList]
  )
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}

export function useBranch() {
  const ctx = React.useContext(BranchContext)
  if (!ctx) throw new Error("useBranch must be used within a BranchProvider")
  return ctx
}
