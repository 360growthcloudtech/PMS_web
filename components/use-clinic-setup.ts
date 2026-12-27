"use client"

import { useSyncExternalStore } from "react"
import { categories } from "@/lib/categories"
import { inventory, procedures, putInventoryItem, putProcedure, putStaff, staff, staffLeaves, TODAY } from "@/lib/data"
import { PACKAGE_PLANS } from "@/lib/packages"
import { signedInId } from "@/lib/session"
import { addBatch, stockKey, takeStock } from "@/lib/stock"
import type { Category, InventoryItem, PackagePlan, Procedure, Staff, StaffLeave, StockBatch, StockMove } from "@/lib/types"

// Procedures, staff, working hours and stock edited this session. In memory only, like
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

export function saveProcedure(p: Procedure) {
  putProcedure(p)
  update({ procedures: [...procedures] })
}

/** Treatments of a renamed category follow it. */
export function saveCategory(category: Category) {
  const at = categories.findIndex((c) => c.id === category.id)
  const before = categories[at]
  if (before) categories[at] = category
  else categories.push(category)
  if (before && before.name !== category.name) moveTreatments(before.name, category.name)
  update({ categories: [...categories], procedures: [...procedures] })
}

/** Its treatments go to the category named `moveTo`. Returns a function that puts everything back. */
export function removeCategory(id: string, moveTo?: string) {
  const at = categories.findIndex((c) => c.id === id)
  const [category] = categories.splice(at, 1)
  const moved = moveTo ? moveTreatments(category.name, moveTo) : []
  update({ categories: [...categories], procedures: [...procedures] })
  return () => {
    categories.splice(at, 0, category)
    for (const p of procedures.filter((x) => moved.includes(x.id))) putProcedure({ ...p, category: category.name })
    update({ categories: [...categories], procedures: [...procedures] })
  }
}

function moveTreatments(from: string, to: string) {
  const moving = procedures.filter((p) => p.category === from)
  for (const p of moving) putProcedure({ ...p, category: to })
  return moving.map((p) => p.id)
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
