"use client"

import { useSyncExternalStore } from "react"
import { TODAY } from "@/lib/data"
import { PROPOSALS, type Proposal } from "@/lib/proposals"

// Offers made and changed this session. In memory only, like bookings.
let state = PROPOSALS
const listeners = new Set<() => void>()

function update(next: Proposal[]) {
  state = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useProposals = () => useSyncExternalStore(subscribe, () => state, () => state)

export const addProposal = (draft: Omit<Proposal, "id" | "createdOn" | "stage">) => update([{ ...draft, id: crypto.randomUUID(), createdOn: TODAY, stage: "quoted" }, ...state])

/** Returns a function that puts the offer back as it was. */
export function changeProposal(id: string, patch: Partial<Proposal>) {
  const before = state.find((p) => p.id === id)
  update(state.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  return () => before && update(state.map((p) => (p.id === id ? before : p)))
}
