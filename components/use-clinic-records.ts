"use client"

import { useSyncExternalStore } from "react"
import { updatePatient } from "@/components/use-patients"
import { addDietChartRecord, addPackageRecord, getBranch, getPatient, getProcedure, invoices as seedInvoices, NOW_TIME, saveInvoiceRecord, TODAY } from "@/lib/data"
import { GST_PCT } from "@/lib/bill"
import { pad } from "@/lib/data/seed"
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

/** Adds the package and an unpaid bill for it; take the money with `collectPayment`. */
export function sellPackage(draft: Omit<PatientPackage, "id" | "usedSessions" | "purchasedOn">, doctorId: string) {
  addPackageRecord({ ...draft, id: crypto.randomUUID(), usedSessions: 0, purchasedOn: TODAY })
  const { patientId, branchId, name, amount } = draft
  const gstAmount = Math.round((amount * GST_PCT) / 100)
  const items: Invoice["items"] = [{ description: `Package: ${name}`, category: getProcedure(draft.procedureId)!.category, qty: 1, rate: amount, gst: GST_PCT }]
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
