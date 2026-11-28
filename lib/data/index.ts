// Centralized data layer. Every portal imports from here, so swapping the
// dummy data for real API calls later only touches this folder.
import type { Appointment, Invoice, PortalKey } from "@/lib/types"
import {
  appointments,
  attendance,
  auditLogs,
  consents,
  consumableUsage,
  dietCharts,
  feedback,
  invoices,
  loyaltyLedger,
  messageLog,
  notes,
  notifications,
  packages,
  patients,
  photos,
  prescriptions,
} from "./generated"
import { branches, inventory, ORGANISATION, procedures, rooms, staff, templates } from "./master"
import { addDays, TODAY } from "./seed"

export {
  appointments,
  attendance,
  auditLogs,
  branches,
  consents,
  consumableUsage,
  dietCharts,
  feedback,
  inventory,
  invoices,
  loyaltyLedger,
  messageLog,
  notes,
  notifications,
  ORGANISATION,
  packages,
  patients,
  photos,
  prescriptions,
  procedures,
  rooms,
  staff,
  templates,
  TODAY,
}
export { NOW_TIME } from "./generated"
export { addDays } from "./seed"

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------
const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((i) => [i.id, i]))
const patientMap = byId(patients)
const staffMap = byId(staff)
const procedureMap = byId(procedures)
const branchMap = byId(branches)
const roomMap = byId(rooms)

export const getPatient = (id: string) => patientMap.get(id)
export const getStaff = (id?: string) => (id ? staffMap.get(id) : undefined)
export const getProcedure = (id: string) => procedureMap.get(id)
export const getBranch = (id: string) => branchMap.get(id)
export const getRoom = (id: string) => roomMap.get(id)
export const getInventoryItem = (id: string, branchId: string) =>
  inventory.find((i) => i.id === id && i.branchId === branchId) ?? inventory.find((i) => i.id === id)

export const patientName = (id: string) => patientMap.get(id)?.name ?? "Unknown"
export const staffName = (id?: string) => (id ? staffMap.get(id)?.name ?? "—" : "—")
export const procedureName = (id: string) => procedureMap.get(id)?.name ?? "—"
export const branchName = (id: string) => branchMap.get(id)?.name ?? "—"

/** `"all"` means every branch (super admin / group view). */
export type BranchFilter = string | "all"
export const inBranch = <T extends { branchId: string }>(items: T[], branch: BranchFilter) =>
  branch === "all" ? items : items.filter((i) => i.branchId === branch)

export const doctors = staff.filter((s) => s.role === "doctor")
export const therapists = staff.filter((s) => s.role === "therapist")

// ---------------------------------------------------------------------------
// Per-portal "logged in" users for the POC
// ---------------------------------------------------------------------------
export const CURRENT_USERS: Record<PortalKey, { id: string; name: string; subtitle: string; branchId: string | "all" }> = {
  patient: { id: "P-0001", name: "Ananya Sharma", subtitle: "UHID SFDMUM010421", branchId: "BR-MUM" },
  doctor: { id: "ST-001", name: "Dr. Meera Kapoor", subtitle: "Cosmetic Dermatology", branchId: "BR-MUM" },
  "super-admin": { id: "ST-029", name: "Vikram Malhotra", subtitle: "Group Director", branchId: "all" },
}

// ---------------------------------------------------------------------------
// Patient-centric selectors
// ---------------------------------------------------------------------------
export const patientAppointments = (patientId: string) =>
  appointments
    .filter((a) => a.patientId === patientId)
    .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
export const patientInvoices = (patientId: string) =>
  invoices.filter((i) => i.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date))
export const patientPackages = (patientId: string) => packages.filter((p) => p.patientId === patientId)
export const patientLoyalty = (patientId: string) =>
  loyaltyLedger.filter((l) => l.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date))
export const patientNotes = (patientId: string) =>
  notes.filter((n) => n.patientId === patientId).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
export const patientPrescriptions = (patientId: string) =>
  prescriptions.filter((p) => p.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date))
export const patientConsents = (patientId: string) => consents.filter((c) => c.patientId === patientId)
export const patientPhotos = (patientId: string) => photos.filter((p) => p.patientId === patientId)
export const patientDietCharts = (patientId: string) => dietCharts.filter((d) => d.patientId === patientId)

// ---------------------------------------------------------------------------
// Aggregates used by dashboards and reports
// ---------------------------------------------------------------------------
export const appointmentsOn = (date: string, branch: BranchFilter = "all") =>
  inBranch(appointments, branch)
    .filter((a) => a.date === date)
    .sort((a, b) => a.start.localeCompare(b.start))

export const isActiveVisit = (a: Appointment) => !["Cancelled", "No Show"].includes(a.status)

export function revenueByDay(branch: BranchFilter, days = 30) {
  const from = addDays(TODAY, -(days - 1))
  const rows = new Map<string, { date: string; cash: number; card: number; upi: number; pending: number; total: number }>()
  for (let d = 0; d < days; d++) {
    const date = addDays(from, d)
    rows.set(date, { date, cash: 0, card: 0, upi: 0, pending: 0, total: 0 })
  }
  for (const inv of inBranch(invoices, branch)) {
    const row = rows.get(inv.date)
    if (!row) continue
    if (inv.mode === "Cash") row.cash += inv.paid
    if (inv.mode === "Card") row.card += inv.paid
    if (inv.mode === "UPI") row.upi += inv.paid
    row.pending += inv.total - inv.paid
    row.total += inv.paid
  }
  return [...rows.values()]
}

export function revenueByCategory(branch: BranchFilter, from = addDays(TODAY, -29)) {
  const totals = new Map<string, number>()
  for (const inv of inBranch(invoices, branch)) {
    if (inv.date < from) continue
    for (const item of inv.items) {
      const value = item.qty * item.rate
      totals.set(item.category, (totals.get(item.category) ?? 0) + value)
    }
  }
  return [...totals.entries()].map(([category, revenue]) => ({ category, revenue })).sort((a, b) => b.revenue - a.revenue)
}

export function revenueByDoctor(branch: BranchFilter, from = addDays(TODAY, -29)) {
  const totals = new Map<string, { revenue: number; visits: number }>()
  for (const inv of inBranch(invoices, branch)) {
    if (inv.date < from) continue
    const t = totals.get(inv.doctorId) ?? { revenue: 0, visits: 0 }
    t.revenue += inv.paid
    t.visits += 1
    totals.set(inv.doctorId, t)
  }
  return [...totals.entries()]
    .map(([doctorId, t]) => ({ doctorId, doctor: staffName(doctorId), ...t }))
    .sort((a, b) => b.revenue - a.revenue)
}

export function sumInvoices(list: Invoice[]) {
  return list.reduce(
    (acc, i) => ({ billed: acc.billed + i.total, collected: acc.collected + i.paid, pending: acc.pending + (i.total - i.paid) }),
    { billed: 0, collected: 0, pending: 0 }
  )
}

export function noShowRate(branch: BranchFilter, from = addDays(TODAY, -29)) {
  const past = inBranch(appointments, branch).filter((a) => a.date >= from && a.date < TODAY)
  const noShow = past.filter((a) => a.status === "No Show").length
  return past.length ? noShow / past.length : 0
}

export function therapistUtilisation(branch: BranchFilter, from = addDays(TODAY, -6)) {
  const capacity = 8.5 * 60 * 6 // minutes per therapist across 6 working days
  return inBranch(therapists, branch).map((t) => {
    const minutes = appointments
      .filter((a) => a.therapistId === t.id && a.date >= from && a.date <= TODAY && isActiveVisit(a))
      .reduce((sum, a) => {
        const [sh, sm] = a.start.split(":").map(Number)
        const [eh, em] = a.end.split(":").map(Number)
        return sum + (eh * 60 + em - (sh * 60 + sm))
      }, 0)
    return { therapist: t.name, branchId: t.branchId, utilisation: Math.min(1, minutes / capacity), sessions: appointments.filter((a) => a.therapistId === t.id && a.date >= from && a.date <= TODAY && isActiveVisit(a)).length }
  })
}
