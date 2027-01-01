"use client"

import * as React from "react"
import { branches, inFilter, isWithin, rooms, type BranchFilter } from "@/lib/data"
import type { Branch, Room } from "@/lib/types"

/** Sample branches and rooms, for the pages that are not connected to the backend yet. The real ones are in lib/clinic-data. */
interface BranchContextValue {
  branch: BranchFilter
  setBranch: (branch: BranchFilter) => void
  /** Everything this person can choose: "all", or the branches of a user. */
  home: BranchFilter
  branchList: Branch[]
  roomList: Room[]
}

const BranchContext = React.createContext<BranchContextValue | null>(null)

export function BranchProvider({
  initialBranch,
  home = "all",
  children,
}: {
  initialBranch: BranchFilter
  home?: BranchFilter
  children: React.ReactNode
}) {
  const [branch, choose] = React.useState<BranchFilter>(initialBranch)

  const value = React.useMemo<BranchContextValue>(() => {
    // A user never leaves their own branches.
    const setBranch = (next: BranchFilter) => choose(isWithin(next, home) ? next : home)
    return {
      branch,
      setBranch,
      home,
      branchList: home === "all" ? branches : branches.filter((b) => inFilter(b.id, home)),
      roomList: home === "all" ? rooms : rooms.filter((r) => inFilter(r.branchId, home)),
    }
  }, [branch, home])
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}

export function useBranch() {
  const ctx = React.useContext(BranchContext)
  if (!ctx) throw new Error("useBranch must be used within a BranchProvider")
  return ctx
}
