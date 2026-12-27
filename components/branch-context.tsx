"use client"

import * as React from "react"
import { branches, deleteRoom, getBranch, getRoom, inFilter, isWithin, putBranch, putRoom, rooms, type BranchFilter } from "@/lib/data"
import type { Branch, Room } from "@/lib/types"

interface BranchContextValue {
  branch: BranchFilter
  setBranch: (branch: BranchFilter) => void
  /** Everything this person can choose: "all", or the branches of a user. */
  home: BranchFilter
  // Edited this session, in memory only. The lists in lib/data are changed too, so every other page sees it.
  branchList: Branch[]
  addBranch: (b: Omit<Branch, "id">) => Branch
  updateBranch: (id: string, patch: Partial<Branch>) => void
  roomList: Room[]
  addRoom: (r: Omit<Room, "id">) => void
  updateRoom: (id: string, patch: Partial<Room>) => void
  /** Returns a function that puts the room back. */
  removeRoom: (id: string) => () => void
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
  const [branchList, setBranchList] = React.useState<Branch[]>(() => [...branches])
  const [roomList, setRoomList] = React.useState<Room[]>(() => [...rooms])

  const value = React.useMemo<BranchContextValue>(() => {
    // A user never leaves their own branches.
    const setBranch = (next: BranchFilter) => choose(isWithin(next, home) ? next : home)
    return {
      branch,
      setBranch,
      home,
      branchList: home === "all" ? branchList : branchList.filter((b) => inFilter(b.id, home)),
      addBranch: (draft) => {
        const created = { ...draft, id: `BR-${draft.code}` }
        putBranch(created)
        setBranchList([...branches])
        return created
      },
      updateBranch: (id, patch) => {
        const current = getBranch(id)
        if (!current) return
        putBranch({ ...current, ...patch })
        setBranchList([...branches])
        // A closed branch cannot stay chosen in the header, and a zone whose branches changed is not what was chosen.
        const closed = patch.status && patch.status !== "Active"
        const moved = "zone" in patch && patch.zone !== current.zone
        if ((closed && branch === id) || ((closed || moved) && branch.startsWith("zone:"))) setBranch(home)
      },
      roomList: home === "all" ? roomList : roomList.filter((r) => inFilter(r.branchId, home)),
      addRoom: (draft) => {
        putRoom({ ...draft, id: `RM-${crypto.randomUUID().slice(0, 8)}` })
        setRoomList([...rooms])
      },
      updateRoom: (id, patch) => {
        const current = getRoom(id)
        if (!current) return
        putRoom({ ...current, ...patch })
        setRoomList([...rooms])
      },
      removeRoom: (id) => {
        const room = getRoom(id)
        deleteRoom(id)
        setRoomList([...rooms])
        return () => {
          if (room) putRoom(room)
          setRoomList([...rooms])
        }
      },
    }
  }, [branch, home, branchList, roomList])
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}

export function useBranch() {
  const ctx = React.useContext(BranchContext)
  if (!ctx) throw new Error("useBranch must be used within a BranchProvider")
  return ctx
}
