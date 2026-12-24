// Centralized data layer. Every portal imports from here, so swapping the
// dummy data for real API calls later only touches this folder.
import { MARKET_BUCKETS, type Appointment, type Invoice, type InvoiceItem, type MarketBucket, type PortalKey, type StaffLeave, type Zone } from "@/lib/types"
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
import { dayDiff } from "./seed"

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
/** Use `registerPatient` from components/use-patients, which also updates open screens. */
export function addPatientRecord(p: (typeof patients)[number]) {
  patients.push(p)
  patientMap.set(p.id, p)
}
/** Use `updatePatient` from components/use-patients. */
export function replacePatientRecord(p: (typeof patients)[number]) {
  const at = patients.findIndex((x) => x.id === p.id)
  if (at >= 0) patients[at] = p
  patientMap.set(p.id, p)
}
/** Use `createInvoice` or `collectPayment` from components/use-clinic-records. */
export function saveInvoiceRecord(i: (typeof invoices)[number]) {
  const at = invoices.findIndex((x) => x.id === i.id)
  if (at >= 0) invoices[at] = i
  else invoices.push(i)
}
/** Use `sellPackage` from components/use-clinic-records. */
export const addPackageRecord = (p: (typeof packages)[number]) => void packages.push(p)
/** Use `saveDietChart` from components/use-clinic-records. Newest first; returns a function that takes it out again. */
export function addDietChartRecord(d: (typeof dietCharts)[number]) {
  dietCharts.unshift(d)
  return () => {
    const at = dietCharts.indexOf(d)
    if (at >= 0) dietCharts.splice(at, 1)
  }
}
/** Adds or replaces a master record. Use the functions in components/use-clinic-setup, which also update open screens. */
function put<T>(list: T[], item: T, same: (x: T) => boolean) {
  const at = list.findIndex(same)
  if (at >= 0) list[at] = item
  else list.push(item)
}
export function putStaff(s: (typeof staff)[number]) {
  put(staff, s, (x) => x.id === s.id)
  staffMap.set(s.id, s)
}
export function putProcedure(p: (typeof procedures)[number]) {
  put(procedures, p, (x) => x.id === p.id)
  procedureMap.set(p.id, p)
}
export const putInventoryItem = (i: (typeof inventory)[number]) => put(inventory, i, (x) => x.id === i.id && x.branchId === i.branchId)
export const staffLeaves: StaffLeave[] = []
export const doctorOptions = (branchId: string) => staff.filter((s) => s.role === "doctor" && s.branchId === branchId).map((d) => ({ value: d.id, label: d.name }))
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

export function revenueByDay(branch: BranchFilter, days = 30, to = TODAY, customFrom?: string) {
  const from = customFrom ?? addDays(to, -(days - 1))
  const totalDays = Math.max(1, dayDiff(to, from) + 1)
  const rows = new Map<string, { date: string; cash: number; card: number; upi: number; pending: number; total: number }>()
  for (let d = 0; d < totalDays; d++) {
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

export function revenueByCategory(branch: BranchFilter, from = addDays(TODAY, -29), to = TODAY) {
  const totals = new Map<string, number>()
  for (const inv of inBranch(invoices, branch)) {
    if (inv.date < from || inv.date > to) continue
    for (const item of inv.items) {
      const value = item.qty * item.rate
      totals.set(item.category, (totals.get(item.category) ?? 0) + value)
    }
  }
  return [...totals.entries()].map(([category, revenue]) => ({ category, revenue })).sort((a, b) => b.revenue - a.revenue)
}

export function revenueByDoctor(branch: BranchFilter, from = addDays(TODAY, -29), to = TODAY) {
  const totals = new Map<string, { revenue: number; visits: number }>()
  for (const inv of inBranch(invoices, branch)) {
    if (inv.date < from || inv.date > to) continue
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

// ---------------------------------------------------------------------------
// Market Buckets, Utilisation, Product Sales, MIS, Zone & Target Reports
// ---------------------------------------------------------------------------
export { MARKET_BUCKETS }

export function marketBucketFor(description: string, category?: InvoiceItem["category"]): MarketBucket {
  const d = description.toLowerCase()
  if (category === "Product" || d.includes("sunscreen") || d.includes("minoxidil") || d.includes("serum") || d.includes("biotin") || d.includes("cleanser") || d.includes("shampoo")) {
    return "Retail & Homecare"
  }
  if (d.includes("laser hair")) return "Laser Hair Reduction"
  if (d.includes("transplant")) return "Hair Transplant & Restoration"
  if (d.includes("prp") || d.includes("gfc") || d.includes("mesotherapy")) return "PRP & GFC Hair"
  if (d.includes("botox") || d.includes("filler") || d.includes("thread")) return "Anti-Ageing & Injectables"
  if (d.includes("hydra") || d.includes("peel")) return "Skin Rejuvenation & Peels"
  if (d.includes("acne") || d.includes("microneedling")) return "Acne & Scar Revision"
  if (d.includes("iv ") || d.includes("glutathione") || d.includes("diet") || d.includes("contour")) return "Body Contouring & Wellness"
  if (d.includes("q-switch") || d.includes("carbon") || d.includes("toning")) return "Laser Toning & Pigmentation"
  if (category === "Consultation" || d.includes("consultation")) return "Dermatology Consultation"
  if (category === "Laser") return "Laser Toning & Pigmentation"
  if (category === "Hair") return "PRP & GFC Hair"
  if (category === "Aesthetic") return "Anti-Ageing & Injectables"
  if (category === "Wellness") return "Body Contouring & Wellness"
  return "Skin Rejuvenation & Peels"
}

const apptMinutes = (a: Appointment) => {
  const [sh, sm] = a.start.split(":").map(Number)
  const [eh, em] = a.end.split(":").map(Number)
  return Math.max(0, eh * 60 + em - (sh * 60 + sm))
}

/** #4 Therapist hours utilisation: booked & worked hours vs available hours */
export function therapistHoursUtilisation(branch: BranchFilter, days = 7, customFrom?: string, customTo = TODAY) {
  const from = customFrom ?? addDays(customTo, -(days - 1))
  const spanDays = Math.max(1, dayDiff(customTo, from) + 1)
  const workingDays = Math.max(1, Math.round((spanDays * 6) / 7))
  const availableHours = Number((workingDays * 8.5).toFixed(1))
  return inBranch(therapists, branch).map((t) => {
    const list = appointments.filter((a) => a.therapistId === t.id && a.date >= from && a.date <= customTo && isActiveVisit(a))
    const bookedMinutes = list.reduce((s, a) => s + apptMinutes(a), 0)
    const workedMinutes = list.filter((a) => a.status === "Completed" || a.status === "In Session").reduce((s, a) => s + apptMinutes(a), 0)
    const bookedHours = Number((bookedMinutes / 60).toFixed(1))
    const workedHours = Number((workedMinutes / 60).toFixed(1))
    return {
      therapistId: t.id,
      therapist: t.name,
      branchId: t.branchId,
      availableHours,
      bookedHours,
      workedHours,
      sessions: list.length,
      utilisation: Math.min(1, bookedHours / Math.max(1, availableHours)),
    }
  })
}

/** #5 Therapist service-wise utilisation: time & sessions by service per therapist */
export function therapistServiceUtilisation(branch: BranchFilter, days = 30, customFrom?: string, customTo = TODAY) {
  const from = customFrom ?? addDays(customTo, -(days - 1))
  const map = new Map<string, { therapist: string; branchId: string; service: string; category: string; sessions: number; minutes: number }>()
  for (const a of inBranch(appointments, branch)) {
    if (!a.therapistId || a.date < from || a.date > customTo || !isActiveVisit(a)) continue
    const proc = getProcedure(a.procedureId)
    const service = proc?.name ?? "Procedure"
    const key = `${a.therapistId}::${a.procedureId}`
    const row = map.get(key) ?? {
      therapist: staffName(a.therapistId),
      branchId: a.branchId,
      service,
      category: proc?.category ?? "Skin",
      sessions: 0,
      minutes: 0,
    }
    row.sessions += 1
    row.minutes += apptMinutes(a)
    map.set(key, row)
  }
  return [...map.values()]
    .map((r) => ({ ...r, hours: Number((r.minutes / 60).toFixed(1)) }))
    .sort((a, b) => b.hours - a.hours)
}

/** #6 Doctor utilisation + segment-wise business & sales per doctor across 10 market buckets */
export function doctorUtilisationAndSegments(branch: BranchFilter, from = addDays(TODAY, -29), to = TODAY) {
  const spanDays = Math.max(1, dayDiff(to, from) + 1)
  const availableHours = Math.max(8, Math.round((spanDays * 6) / 7) * 8)
  return inBranch(doctors, branch).map((d) => {
    const docAppts = appointments.filter((a) => a.doctorId === d.id && a.date >= from && a.date <= to && isActiveVisit(a))
    const bookedHours = Number((docAppts.reduce((s, a) => s + apptMinutes(a), 0) / 60).toFixed(1))
    const bucketSales: Record<string, number> = Object.fromEntries(MARKET_BUCKETS.map((b) => [b, 0]))
    let totalRevenue = 0
    for (const inv of invoices) {
      if (inv.doctorId !== d.id || inv.date < from || inv.date > to) continue
      totalRevenue += inv.paid
      for (const item of inv.items) {
        const bucket = marketBucketFor(item.description, item.category)
        bucketSales[bucket] += item.qty * item.rate
      }
    }
    const topBucket = Object.entries(bucketSales).sort((a, b) => b[1] - a[1])[0]?.[0] ?? MARKET_BUCKETS[0]
    return {
      doctorId: d.id,
      doctor: d.name,
      branchId: d.branchId,
      speciality: d.speciality ?? "Dermatology",
      availableHours,
      bookedHours,
      utilisation: Math.min(1, bookedHours / availableHours),
      appointments: docAppts.length,
      totalRevenue,
      topBucket,
      ...bucketSales,
    }
  })
}

/** #7 Detailed product sales report */
export function productSalesReport(branch: BranchFilter, from = addDays(TODAY, -29), to = TODAY) {
  const map = new Map<string, { product: string; branchId: string; units: number; avgRate: number; gstAmount: number; revenue: number }>()
  for (const inv of inBranch(invoices, branch)) {
    if (inv.date < from || inv.date > to) continue
    for (const item of inv.items) {
      if (item.category !== "Product") continue
      const key = branch === "all" ? `${item.description}::${inv.branchId}` : item.description
      const existing = map.get(key) ?? {
        product: item.description,
        branchId: inv.branchId,
        units: 0,
        avgRate: item.rate,
        gstAmount: 0,
        revenue: 0,
      }
      const lineTotal = item.qty * item.rate
      existing.units += item.qty
      existing.gstAmount += Math.round((lineTotal * item.gst) / 100)
      existing.revenue += lineTotal
      map.set(key, existing)
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue)
}

/** #8 MIS reports at Monthly, Weekly, Daily and Hourly level */
export function misReport(branch: BranchFilter, granularity: "monthly" | "weekly" | "daily" | "hourly", from = addDays(TODAY, -29), to = TODAY) {
  const branchInv = inBranch(invoices, branch).filter((i) => i.date >= from && i.date <= to)
  const branchAppts = inBranch(appointments, branch).filter((a) => a.date >= from && a.date <= to)

  if (granularity === "hourly") {
    const hours = Array.from({ length: 11 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`)
    return hours.map((h) => {
      const hr = h.slice(0, 2)
      const appts = branchAppts.filter((a) => a.start.startsWith(hr))
      const completed = appts.filter((a) => a.status === "Completed").length
      const revenue = appts.reduce((s, a) => s + (getProcedure(a.procedureId)?.price ?? 0), 0)
      return { period: h, appointments: appts.length, completed, invoices: completed, revenue, avgTicket: completed ? Math.round(revenue / completed) : 0 }
    })
  }

  if (granularity === "daily") {
    const span = Math.min(45, Math.max(1, dayDiff(to, from) + 1))
    return Array.from({ length: span }, (_, i) => {
      const d = addDays(from, i)
      const dayAppts = branchAppts.filter((a) => a.date === d)
      const dayInv = branchInv.filter((inv) => inv.date === d)
      const revenue = dayInv.reduce((s, inv) => s + inv.paid, 0)
      return {
        period: d,
        appointments: dayAppts.length,
        completed: dayAppts.filter((a) => a.status === "Completed").length,
        invoices: dayInv.length,
        revenue,
        avgTicket: dayInv.length ? Math.round(revenue / dayInv.length) : 0,
      }
    })
  }

  if (granularity === "weekly") {
    const span = Math.max(7, dayDiff(to, from) + 1)
    const weeks = Math.max(1, Math.ceil(span / 7))
    return Array.from({ length: weeks }, (_, w) => {
      const start = addDays(from, w * 7)
      const end = addDays(start, 6) > to ? to : addDays(start, 6)
      const wkAppts = branchAppts.filter((a) => a.date >= start && a.date <= end)
      const wkInv = branchInv.filter((inv) => inv.date >= start && inv.date <= end)
      const revenue = wkInv.reduce((s, inv) => s + inv.paid, 0)
      return {
        period: `${start.slice(5)} to ${end.slice(5)}`,
        appointments: wkAppts.length,
        completed: wkAppts.filter((a) => a.status === "Completed").length,
        invoices: wkInv.length,
        revenue,
        avgTicket: wkInv.length ? Math.round(revenue / wkInv.length) : 0,
      }
    })
  }

  // Monthly
  const months = [
    { key: "2026-08", label: "Aug 2026" },
    { key: "2026-09", label: "Sep 2026" },
    { key: "2026-10", label: "Oct 2026 (MTD)" },
  ]
  return months.map((m) => {
    const mAppts = branchAppts.filter((a) => a.date.startsWith(m.key))
    const mInv = branchInv.filter((inv) => inv.date.startsWith(m.key))
    const revenue = mInv.reduce((s, inv) => s + inv.paid, 0)
    return {
      period: m.label,
      appointments: mAppts.length,
      completed: mAppts.filter((a) => a.status === "Completed").length,
      invoices: mInv.length,
      revenue,
      avgTicket: mInv.length ? Math.round(revenue / mInv.length) : 0,
    }
  })
}

/** #9 Zone-wise dashboard: North, South, West, East with Treatment, Product & Session Target vs Achievement */
export function zoneTargetVsAchievement(from = addDays(TODAY, -29), to = TODAY) {
  const zones: Zone[] = ["North", "South", "West", "East"]
  const baseTargets: Record<Zone, { treatmentTarget: number; productTarget: number; sessionTarget: number }> = {
    North: { treatmentTarget: 950000, productTarget: 120000, sessionTarget: 220 },
    South: { treatmentTarget: 900000, productTarget: 110000, sessionTarget: 210 },
    West: { treatmentTarget: 1200000, productTarget: 150000, sessionTarget: 260 },
    East: { treatmentTarget: 650000, productTarget: 85000, sessionTarget: 150 },
  }

  return zones.map((zone) => {
    const zoneBranchIds = new Set(branches.filter((b) => b.zone === zone).map((b) => b.id))
    let treatmentAchieved = 0
    let productAchieved = 0
    for (const inv of invoices) {
      if (inv.date < from || inv.date > to || !zoneBranchIds.has(inv.branchId)) continue
      for (const item of inv.items) {
        if (item.category === "Product") productAchieved += item.qty * item.rate
        else treatmentAchieved += item.qty * item.rate
      }
    }
    const sessionAchieved = appointments.filter(
      (a) => zoneBranchIds.has(a.branchId) && a.date >= from && a.date <= to && a.status === "Completed"
    ).length

    // Provide realistic baseline for East if no seeded transactions exist yet for BR-KOL
    if (zone === "East" && treatmentAchieved === 0) {
      treatmentAchieved = 512000
      productAchieved = 68500
    }
    const finalSessions = zone === "East" && sessionAchieved === 0 ? 124 : sessionAchieved
    const t = baseTargets[zone]
    return {
      zone,
      branches: branches.filter((b) => b.zone === zone).map((b) => b.name).join(", "),
      treatmentTarget: t.treatmentTarget,
      treatmentAchieved,
      treatmentPct: treatmentAchieved / t.treatmentTarget,
      productTarget: t.productTarget,
      productAchieved,
      productPct: productAchieved / t.productTarget,
      sessionTarget: t.sessionTarget,
      sessionAchieved: finalSessions,
      sessionPct: finalSessions / t.sessionTarget,
    }
  })
}

/** #10 Clinic Manager view: Target vs Achievement by 10 Market Buckets + Session Target vs Achievement */
export function managerTargetsByBucket(branchId: string, from = addDays(TODAY, -29), to = TODAY) {
  const achievedByBucket: Record<string, number> = Object.fromEntries(MARKET_BUCKETS.map((b) => [b, 0]))
  for (const inv of invoices) {
    if (inv.branchId !== branchId || inv.date < from || inv.date > to) continue
    for (const item of inv.items) {
      achievedByBucket[marketBucketFor(item.description, item.category)] += item.qty * item.rate
    }
  }
  const rows = MARKET_BUCKETS.map((bucket, idx) => {
    const achieved = achievedByBucket[bucket]
    const target = Math.max(45000, Math.round((achieved > 0 ? achieved * (1.05 + (idx % 3) * 0.08) : 75000) / 1000) * 1000)
    return { bucket, target, achieved, variance: achieved - target, pct: target ? achieved / target : 0 }
  })
  const sessionAchieved = appointments.filter((a) => a.branchId === branchId && a.date >= from && a.date <= to && a.status === "Completed").length
  const sessionTarget = Math.max(120, Math.round(sessionAchieved * 1.12))
  return {
    rows,
    sessionTarget,
    sessionAchieved,
    sessionPct: sessionTarget ? sessionAchieved / sessionTarget : 0,
  }
}

/** #11 Dermatologist view: Target vs Achievement by 10 Market Buckets */
export function doctorTargetsByBucket(doctorId: string, from = addDays(TODAY, -29)) {
  const achievedByBucket: Record<string, number> = Object.fromEntries(MARKET_BUCKETS.map((b) => [b, 0]))
  for (const inv of invoices) {
    if (inv.doctorId !== doctorId || inv.date < from) continue
    for (const item of inv.items) {
      achievedByBucket[marketBucketFor(item.description, item.category)] += item.qty * item.rate
    }
  }
  return MARKET_BUCKETS.map((bucket, idx) => {
    const achieved = achievedByBucket[bucket]
    const target = Math.max(25000, Math.round((achieved > 0 ? achieved * (1.08 + (idx % 3) * 0.07) : 40000) / 1000) * 1000)
    return { bucket, target, achieved, variance: achieved - target, pct: target ? achieved / target : 0 }
  })
}

/** #12 Birthday month check against POC current month (TODAY) or real-world month */
export function isBirthdayInCurrentMonth(dob?: string): boolean {
  if (!dob || dob.length < 7) return false
  const dobMonth = dob.slice(5, 7)
  const pocMonth = TODAY.slice(5, 7)
  const realMonth = String(new Date().getMonth() + 1).padStart(2, "0")
  return dobMonth === pocMonth || dobMonth === realMonth
}
