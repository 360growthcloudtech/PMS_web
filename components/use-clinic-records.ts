"use client"

import { useSyncExternalStore } from "react"
import { updatePatient } from "@/components/use-patients"
import { addDietChartRecord, addPackageRecord, getBranch, getPatient, getProcedure, invoices as seedInvoices, NOW_TIME, saveInvoiceRecord, TODAY } from "@/lib/data"
import { pad } from "@/lib/data/seed"
import { signedInId } from "@/lib/session"
import type { Consent, DietChart, Invoice, LoyaltyTxn, PatientPackage, PaymentMode, RecordBody, VisitRecord } from "@/lib/types"

// Everything added to patient charts this session: visit records, bills, payments.
// In memory only, like bookings; a real build would replace this with API calls.
interface ClinicRecords {
  records: VisitRecord[]
  invoices: Invoice[]
  loyalty: LoyaltyTxn[]
  /** Package id → sessions used by bills made this session. */
  sessionsUsed: Record<string, number>
  /** Consents signed this session; they replace the seeded one with the same id. */
  consents: Consent[]
}

let state: ClinicRecords = { records: [], invoices: [...seedInvoices], loyalty: [], sessionsUsed: {}, consents: [] }
const listeners = new Set<() => void>()

function update(patch: Partial<ClinicRecords>) {
  state = { ...state, ...patch }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useClinicRecords() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export function addRecord(base: Pick<VisitRecord, "patientId" | "appointmentId" | "byId">, body: RecordBody) {
  update({ records: [...state.records, { ...base, ...body, id: crypto.randomUUID(), date: TODAY, time: NOW_TIME }] })
}

/** Bills keep the name of the category, so reports would list a renamed one twice. */
export function renameBilledCategory(from: string, to: string) {
  const renamed = (i: Invoice): Invoice => (i.items.some((x) => x.category === from) ? { ...i, category: i.category === from ? to : i.category, items: i.items.map((x) => (x.category === from ? { ...x, category: to } : x)) } : i)
  seedInvoices.forEach((invoice, at) => (seedInvoices[at] = renamed(invoice)))
  update({ invoices: state.invoices.map(renamed) })
}

/** Returns a function that puts the record back. */
export function removeRecord(record: VisitRecord) {
  update({ records: state.records.filter((r) => r !== record) })
  return () => update({ records: [...state.records, record] })
}

/** Returns a function that takes the consent back. */
export function saveConsent(consent: Consent) {
  update({ consents: [...state.consents, consent] })
  return () => update({ consents: state.consents.filter((c) => c !== consent) })
}

export const withSavedConsents = (consents: Consent[], saved: Consent[]) => [...consents.filter((c) => !saved.some((s) => s.id === c.id)), ...saved]

export const withSessionsUsed = (packages: PatientPackage[], used: ClinicRecords["sessionsUsed"]) =>
  packages.map((p) => (used[p.id] ? { ...p, usedSessions: p.usedSessions + used[p.id] } : p))

/** Takes one session off a package without a bill. */
export const closeSession = (packageId: string) => update({ sessionsUsed: { ...state.sessionsUsed, [packageId]: (state.sessionsUsed[packageId] ?? 0) + 1 } })

/** Moves the patient's totals and points along with money received or billed. */
function settle(invoice: Invoice, billed: number, paid: number, redeemed: number) {
  const patient = getPatient(invoice.patientId)
  if (!patient) return []
  const earned = Math.floor(paid / 100)
  let balance = patient.loyaltyPoints
  const entry = (type: LoyaltyTxn["type"], points: number): LoyaltyTxn => {
    balance += points
    return { id: crypto.randomUUID(), patientId: patient.id, date: TODAY, type, points, reference: invoice.number, balance }
  }
  const entries = [...(redeemed ? [entry("Redeemed", -redeemed)] : []), ...(earned ? [entry("Earned", earned)] : [])]
  updatePatient(patient.id, { totalSpent: patient.totalSpent + paid, pendingDue: patient.pendingDue + billed - paid, loyaltyPoints: balance })
  return entries
}

/** Adds points, or takes them away when `points` is negative. Returns a function that undoes it. */
export function adjustPoints(patientId: string, points: number, reason: string) {
  const patient = getPatient(patientId)
  if (!patient) return () => {}
  const balance = patient.loyaltyPoints + points
  const entry: LoyaltyTxn = { id: crypto.randomUUID(), patientId, date: TODAY, type: "Adjusted", points, reference: reason, balance, byId: signedInId() }
  updatePatient(patientId, { loyaltyPoints: balance })
  update({ loyalty: [...state.loyalty, entry] })
  return () => {
    // Points may have moved since, so take back only this change.
    updatePatient(patientId, { loyaltyPoints: getPatient(patientId)!.loyaltyPoints - points })
    update({ loyalty: state.loyalty.filter((l) => l !== entry) })
  }
}

const statusOf = (total: number, paid: number): Invoice["status"] => (paid >= total ? "Paid" : paid > 0 ? "Partial" : "Pending")

export function createInvoice(draft: Omit<Invoice, "id" | "number" | "status" | "date" | "category">, usedPackages: PatientPackage[]) {
  const seq = pad(state.invoices.length + 1, 5)
  const invoice: Invoice = {
    ...draft,
    id: `IV-${seq}`,
    number: `INV/${getBranch(draft.branchId)?.code}/26-27/${seq}`,
    date: TODAY,
    status: statusOf(draft.total, draft.paid),
    category: draft.items[0].category,
  }
  saveInvoiceRecord(invoice)
  const sessionsUsed = { ...state.sessionsUsed }
  for (const p of usedPackages) sessionsUsed[p.id] = (sessionsUsed[p.id] ?? 0) + 1
  const loyalty = settle(invoice, invoice.total, invoice.paid, invoice.loyaltyRedeemed)
  update({ invoices: [...state.invoices, invoice], sessionsUsed, loyalty: [...state.loyalty, ...loyalty] })
  return invoice
}

/** Adds a package for each treatment and one unpaid bill for all; take the money with `collectPayment`. */
export function sellPackage(drafts: Omit<PatientPackage, "id" | "usedSessions" | "purchasedOn">[], doctorId: string) {
  drafts.forEach((d) => addPackageRecord({ ...d, id: crypto.randomUUID(), usedSessions: 0, purchasedOn: TODAY }))
  const { patientId, branchId } = drafts[0]
  const items: Invoice["items"] = drafts.map((d) => {
    const { category, gst } = getProcedure(d.procedureId)!
    return { description: `Package: ${d.name}`, category, qty: 1, rate: d.amount, gst }
  })
  const amount = drafts.reduce((sum, d) => sum + d.amount, 0)
  const gstAmount = drafts.reduce((sum, d) => sum + Math.round((d.amount * getProcedure(d.procedureId)!.gst) / 100), 0)
  return createInvoice({ patientId, branchId, doctorId, items, subtotal: amount, discount: 0, gstAmount, loyaltyRedeemed: 0, total: amount + gstAmount, paid: 0, mode: "UPI" }, [])
}

/** Returns a function that takes the chart back. */
export function saveDietChart(chart: DietChart) {
  const remove = addDietChartRecord(chart)
  update({})
  return () => {
    remove()
    update({})
  }
}

export function collectPayment(invoice: Invoice, amount: number, mode: PaymentMode) {
  const paid = invoice.paid + amount
  const next: Invoice = { ...invoice, paid, status: statusOf(invoice.total, paid), mode: invoice.paid ? invoice.mode : mode }
  saveInvoiceRecord(next)
  const loyalty = settle(next, 0, amount, 0)
  update({ invoices: state.invoices.map((i) => (i.id === next.id ? next : i)), loyalty: [...state.loyalty, ...loyalty] })
}
