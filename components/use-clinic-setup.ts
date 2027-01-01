"use client"

import { useSyncExternalStore } from "react"
import type { StaffProfile } from "@/lib/api/clinic"
import { categories } from "@/lib/categories"
import { branches, inventory, OWNER, procedures, putInventoryItem, putStaff, staff, TODAY } from "@/lib/data"
import { PACKAGE_PLANS } from "@/lib/packages"
import { signedInId } from "@/lib/session"
import { addBatch, stockKey, takeStock } from "@/lib/stock"
import type { Category, InventoryItem, PackagePlan, Procedure, Staff, StaffLeave, StockBatch, StockMove } from "@/lib/types"

// Sample data for the pages that are not connected to the backend yet; the real lists are in lib/clinic-data.
// Procedures, staff and stock edited this session. In memory only, like
// bookings; the lists in lib/data are changed too, so every other page sees the edits.
interface ClinicSetup {
  /** Treatment categories. */
  categories: Category[]
  procedures: Procedure[]
  staff: Staff[]
  leaves: StaffLeave[]
  inventory: InventoryItem[]
  /** Ready packages. */
  plans: PackagePlan[]
  /** Newest first. */
  moves: StockMove[]
  /** Id of the signed-in person who was added to the sample staff. */
  signedIn?: string
}

let state: ClinicSetup = { categories: [...categories], procedures: [...procedures], staff: [...staff], leaves: [], inventory: [...inventory], plans: PACKAGE_PLANS, moves: [] }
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

export function saveStaff(s: Staff) {
  putStaff(s)
  update({ staff: [...staff] })
}

/** The sample data does not know who signs in, so the person takes a place in the sample staff: the super admin that of the sample one, everyone else as a new user of the first sample branch. */
export function addSignedIn(me: StaffProfile) {
  const sample = staff.find((s) => s.id === OWNER.id)!
  const details = { name: me.name, email: me.email }
  putStaff(me.isSuperAdmin ? { ...sample, ...details } : { ...sample, ...details, id: me.staffId, role: "user", phone: "", branchId: branches[0].id })
  update({ staff: [...staff], signedIn: me.staffId })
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
