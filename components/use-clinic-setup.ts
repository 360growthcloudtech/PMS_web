"use client"

import { useSyncExternalStore } from "react"
import { inventory, procedures, putInventoryItem, putProcedure, putStaff, staff, staffLeaves, TODAY } from "@/lib/data"
import { PACKAGE_PLANS } from "@/lib/packages"
import { signedInId } from "@/lib/session"
import { addBatch, stockKey, takeStock } from "@/lib/stock"
import type { InventoryItem, PackagePlan, Procedure, Staff, StaffLeave, StockBatch, StockMove } from "@/lib/types"

// Procedures, staff, working hours and stock edited this session. In memory only, like
// bookings; the lists in lib/data are changed too, so every other page sees the edits.
interface ClinicSetup {
  procedures: Procedure[]
  staff: Staff[]
  leaves: StaffLeave[]
  inventory: InventoryItem[]
  /** Ready packages. */
  plans: PackagePlan[]
  /** Newest first. */
  moves: StockMove[]
}

let state: ClinicSetup = { procedures: [...procedures], staff: [...staff], leaves: [], inventory: [...inventory], plans: PACKAGE_PLANS, moves: [] }
const listeners = new Set<() => void>()

function update(patch: Partial<ClinicSetup>) {
  state = { ...state, ...patch }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useClinicSetup() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`

export function saveProcedure(p: Procedure) {
  putProcedure(p)
  update({ procedures: [...procedures] })
}

export function saveStaff(s: Staff) {
  putStaff(s)
  update({ staff: [...staff] })
}

export function savePlan(plan: PackagePlan) {
  update({ plans: state.plans.some((p) => p.id === plan.id) ? state.plans.map((p) => (p.id === plan.id ? plan : p)) : [plan, ...state.plans] })
}

/** Returns a function that puts the package back where it was. */
export function removePlan(id: string) {
  const at = state.plans.findIndex((p) => p.id === id)
  const plan = state.plans[at]
  update({ plans: state.plans.filter((p) => p.id !== id) })
  return () => update({ plans: state.plans.toSpliced(at, 0, plan) })
}

export function addLeave(leave: Omit<StaffLeave, "id">) {
  staffLeaves.push({ ...leave, id: crypto.randomUUID() })
  update({ leaves: [...staffLeaves] })
}

export function removeLeave(id: string) {
  staffLeaves.splice(0, staffLeaves.length, ...staffLeaves.filter((l) => l.id !== id))
  update({ leaves: [...staffLeaves] })
}

export function saveItem(item: InventoryItem) {
  putInventoryItem(item)
  update({ inventory: [...inventory] })
}

function record(item: InventoryItem, move: Pick<StockMove, "type" | "qty" | "batch" | "details">, date = TODAY) {
  putInventoryItem(item)
  update({
    inventory: [...inventory],
    moves: [{ ...move, id: crypto.randomUUID(), date, itemId: item.id, branchId: item.branchId, byId: signedInId() }, ...state.moves],
  })
}

const current = (key: string) => inventory.find((i) => stockKey(i) === key)

export function stockIn(key: string, batch: StockBatch, details: string, date: string) {
  const item = current(key)
  if (item) record(addBatch(item, batch), { type: "Purchase", qty: batch.qty, batch: batch.no, details }, date)
}

export function stockOut(key: string, from: StockBatch[], qty: number, type: StockMove["type"], details: string) {
  const item = current(key)
  if (!item) return
  const taken = takeStock(item, from, qty)
  record(taken.item, { type, qty: -qty, batch: taken.batch, details })
}
