import { addDays, attendance, branches, type BranchFilter, doctors, getProcedure, inBranch, inFilter, invoices as seedInvoices, isActiveVisit, loyaltyLedger, messageLog, sumInvoices, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { TIERS, tierFor } from "@/lib/loyalty"
import { roomStatusNow } from "@/lib/rooms"
import { availableStock, EXPIRY_DAYS, expiredStock, stockState } from "@/lib/stock"
import { branchStorage, usedBy } from "@/lib/storage"
import { type ClinicTargets, clinicScorecard } from "@/lib/targets"
import type { Appointment, Feedback, InventoryItem, Invoice, LoyaltyTxn, Patient, PatientPackage, Room, StaffLeave } from "@/lib/types"

/** Everything the dashboard adds up. All lists are the live ones, for every branch. */
export interface DashboardData {
  appointments: Appointment[]
  invoices: Invoice[]
  patients: Patient[]
  feedback: Feedback[]
  packages: PatientPackage[]
  inventory: InventoryItem[]
  loyalty: LoyaltyTxn[]
  leaves: StaffLeave[]
  rooms: Room[]
  targets: ClinicTargets[]
}
export interface DashboardFilter {
  branch: BranchFilter
  from: string
  to: string
  doctorId?: string
  /** What the visit was for, as on its bill. */
  category?: string
}

export const METRICS = {
  collected: { label: "Collected", unit: "money", good: 1, hint: "Money received on bills made in these days" },
  unpaid: { label: "Unpaid", unit: "money", good: -1, hint: "Still to be paid on bills made in these days" },
  visits: { label: "Visits", unit: "count", good: 1, hint: "Bookings, without the cancelled and missed ones" },
  newPatients: { label: "New patients", unit: "count", good: 1, hint: "Registered in these days" },
  averageBill: { label: "Average bill", unit: "money", good: 1, hint: "Billed amount divided by number of bills" },
  products: { label: "Product sales", unit: "money", good: 1, hint: "Medicines and products on bills, before GST" },
  noShow: { label: "Missed visits", unit: "percent", good: -1, hint: "Share of patients who were due and did not come" },
  rating: { label: "Rating", unit: "rating", good: 1, hint: "Average stars given by patients" },
} as const
export type MetricId = keyof typeof METRICS
export const METRIC_IDS = Object.keys(METRICS) as MetricId[]
/** These grow with the number of days, so two periods are compared per day. */
export const ADDS_UP: MetricId[] = ["collected", "unpaid", "visits", "newPatients", "products"]

const FIRST_DAY = seedInvoices.reduce((d, i) => (i.date < d ? i.date : d), TODAY)

const visitCategory = (a: Appointment) => {
  const p = getProcedure(a.procedureId)
  return !p || p.roomType === "Consultation" ? "Consultation" : p.category
}
const productsOn = (i: Invoice) => i.items.reduce((n, x) => n + (x.category === "Product" ? x.qty * x.rate : 0), 0)
const sumBy = <T,>(rows: T[], value: (row: T) => number) => rows.reduce((n, r) => n + value(r), 0)
const countBy = <T,>(rows: T[], key: (row: T) => string) => {
  const counts = new Map<string, number>()
  for (const r of rows) counts.set(key(r), (counts.get(key(r)) ?? 0) + 1)
  return counts
}

interface Slice {
  visits: Appointment[]
  bills: Invoice[]
  registered: Patient[]
  reviews: Feedback[]
}

/** Null where there is nothing to work out an average from. */
function measure({ visits, bills, registered, reviews }: Slice): Record<MetricId, number | null> {
  const { billed, collected, pending } = sumInvoices(bills)
  const due = visits.filter((a) => !["Cancelled", "Booked", "Confirmed"].includes(a.status))
  return {
    collected,
    unpaid: pending,
    visits: visits.filter(isActiveVisit).length,
    newPatients: registered.length,
    averageBill: bills.length ? billed / bills.length : null,
    products: sumBy(bills, productsOn),
    noShow: due.length ? due.filter((a) => a.status === "No Show").length / due.length : null,
    rating: reviews.length ? sumBy(reviews, (f) => f.rating) / reviews.length : null,
  }
}

const between = (from: string, to: string) => (row: { date: string }) => row.date >= from && row.date <= to

export function buildDashboard(data: DashboardData, { branch, from, to, doctorId, category }: DashboardFilter) {
  const days = Math.max(1, dayDiff(to, from) + 1)
  const billCategory = new Map(data.invoices.flatMap((i) => (i.appointmentId ? [[i.appointmentId, i.category as string] as const] : [])))
  const categoryOf = (a: Appointment) => billCategory.get(a.id) ?? visitCategory(a)

  // Each chart leaves out its own choice, so the other bars stay there to pick from.
  const visitsFor = (skip?: "doctor" | "category" | "branch") =>
    data.appointments.filter((a) => (skip === "branch" || inFilter(a.branchId, branch)) && (skip === "doctor" || !doctorId || a.doctorId === doctorId) && (skip === "category" || !category || categoryOf(a) === category))
  const billsFor = (skip?: "doctor" | "category" | "branch") =>
    data.invoices.filter((i) => (skip === "branch" || inFilter(i.branchId, branch)) && (skip === "doctor" || !doctorId || i.doctorId === doctorId) && (skip === "category" || !category || i.category === category))

  const visits = visitsFor()
  const bills = billsFor()
  const visitById = new Map(visits.map((a) => [a.id, a]))
  const theirs = doctorId || category ? new Set(visits.map((a) => a.patientId)) : null
  const patients = inBranch(data.patients, branch).filter((p) => !theirs || theirs.has(p.id))
  const reviewers = category ? new Set([...visitById.values()].map((a) => `${a.patientId}:${a.date}`)) : null
  const reviews = inBranch(data.feedback, branch).filter((f) => (!doctorId || f.doctorId === doctorId) && (!reviewers || reviewers.has(`${f.patientId}:${f.date}`)))

  const slice = (a: string, b: string): Slice => ({
    visits: visits.filter(between(a, b)),
    bills: bills.filter(between(a, b)),
    registered: patients.filter((p) => p.registeredOn >= a && p.registeredOn <= b),
    reviews: reviews.filter(between(a, b)),
  })
  const now = slice(from, to)

  // The days before, as many of them as there are records for.
  const beforeTo = addDays(from, -1)
  const wanted = addDays(from, -days)
  const beforeFrom = wanted < FIRST_DAY ? FIRST_DAY : wanted
  const beforeDays = dayDiff(beforeTo, beforeFrom) + 1
  const comparable = beforeDays >= Math.min(days, 7)
  const before = comparable ? slice(beforeFrom, beforeTo) : null

  // One day makes no line, so short periods are drawn with the days that led to them.
  const chartFrom = days < 7 ? addDays(to, -13) : from
  const byDay = (a: string, b: string) => {
    const rows = new Map<string, Slice>()
    for (let d = a; d <= b; d = addDays(d, 1)) rows.set(d, { visits: [], bills: [], registered: [], reviews: [] })
    for (const v of visits) rows.get(v.date)?.visits.push(v)
    for (const i of bills) rows.get(i.date)?.bills.push(i)
    for (const p of patients) rows.get(p.registeredOn)?.registered.push(p)
    for (const f of reviews) rows.get(f.date)?.reviews.push(f)
    return [...rows].map(([date, s]) => ({ date, ...measure(s) }))
  }
  const trend = byDay(chartFrom, to)
  const trendBefore = comparable && beforeDays === days && days >= 7 ? byDay(beforeFrom, beforeTo) : null

  const totals = measure(now)
  const itemsTotal = sumBy(now.bills, (i) => sumBy(i.items, (x) => x.qty * x.rate))
  const totalsBefore = before && measure(before)
  const metrics = Object.fromEntries(
    METRIC_IDS.map((id) => {
      const value = totals[id]
      const old = totalsBefore?.[id] ?? null
      const enough = id !== "rating" || (before?.reviews.length ?? 0) >= 10
      const change = value === null || !old || !enough ? null : (ADDS_UP.includes(id) ? value / days / (old / beforeDays) : value / old) - 1
      return [id, { value, change }]
    })
  ) as Record<MetricId, { value: number | null; change: number | null }>

  // Who and what brings the money in
  const inRange = between(from, to)
  const group = (rows: Invoice[], key: (i: Invoice) => string) => {
    const sums = new Map<string, { value: number; bills: number }>()
    for (const i of rows) {
      const s = sums.get(key(i)) ?? { value: 0, bills: 0 }
      sums.set(key(i), { value: s.value + i.paid, bills: s.bills + 1 })
    }
    return sums
  }
  const biggestFirst = <T extends { value: number }>(rows: T[]) => rows.sort((a, b) => b.value - a.value)
  const perCategory = group(billsFor("category").filter(inRange), (i) => i.category)
  const perDoctor = group(billsFor("doctor").filter(inRange), (i) => i.doctorId)
  const perBranch = group(billsFor("branch").filter(inRange), (i) => i.branchId)
  const month = TODAY.slice(0, 7)

  // Busy hours, Monday first
  const active = now.visits.filter(isActiveVisit)
  const cells = countBy(active, (a) => `${(new Date(`${a.date}T00:00:00Z`).getUTCDay() + 6) % 7}:${Number(a.start.slice(0, 2))}`)
  const starts = active.map((a) => Number(a.start.slice(0, 2)))
  const firstHour = Math.min(10, ...starts)
  const lastHour = Math.max(18, ...starts)

  // Patients seen
  const seen = active.filter((a) => a.status === "Completed" || a.status === "In Session")
  const perPatient = countBy(seen, (a) => a.patientId)
  const treated = new Set(seen.filter((a) => a.type === "Procedure").map((a) => a.patientId))
  const packages = inBranch(data.packages, branch).filter((p) => !theirs || theirs.has(p.patientId))
  const open = packages.filter((p) => p.usedSessions < p.totalSessions && p.validTill >= TODAY)
  const withPackage = new Set(open.map((p) => p.patientId))
  const consulted = new Set(seen.filter((a) => a.type === "Consultation").map((a) => a.patientId))

  // Points
  const members = new Set(patients.map((p) => p.id))
  const points = [...loyaltyLedger, ...data.loyalty].filter((l) => members.has(l.patientId) && inRange(l))
  const levels = countBy(patients, (p) => tierFor(p.loyaltyPoints).tier.name)

  // Shelf
  const stock = inBranch(data.inventory, branch)
  const soon = addDays(TODAY, EXPIRY_DAYS)
  const sold = new Map<string, number>()
  for (const i of now.bills) for (const x of i.items) if (x.category === "Product") sold.set(x.description, (sold.get(x.description) ?? 0) + x.qty * x.rate)
  const short = stock.filter((i) => stockState(i, TODAY) !== "In stock").sort((a, b) => availableStock(a, TODAY) / (a.reorderLevel || 1) - availableStock(b, TODAY) / (b.reorderLevel || 1))

  // Right now, whatever period is chosen
  const today = visits.filter((a) => a.date === TODAY).sort((a, b) => a.start.localeCompare(b.start))
  const states = countBy(today, (a) => a.status)
  const on = (...s: string[]) => s.reduce((n, x) => n + (states.get(x) ?? 0), 0)
  const rooms = inBranch(data.rooms, branch).map((r) => roomStatusNow(r, data.appointments).state)
  const away = new Set(data.leaves.filter((l) => l.from <= TODAY && l.to >= TODAY).map((l) => l.staffId))
  const team = inBranch(attendance, branch).filter((a) => a.date === TODAY)
  const messages = inBranch(messageLog, branch).filter((m) => m.sentAt.slice(0, 10) >= addDays(TODAY, -6) && m.sentAt.slice(0, 10) <= TODAY)
  const openBranches = branches.filter((b) => b.status === "Active")
  const storage = openBranches.filter((b) => inFilter(b.id, branch)).map((b) => ({ branch: b, ...branchStorage(b.id) }))

  return {
    days,
    beforeDays: comparable ? beforeDays : 0,
    chartDays: trend.length,
    metrics,
    /** Products as a share of everything on the bills, before GST. */
    productShare: itemsTotal ? (totals.products ?? 0) / itemsTotal : null,
    trend: trend.map((row, i) => ({ ...row, before: trendBefore?.[i] })),
    hasBefore: !!trendBefore,
    modes: (["UPI", "Card", "Cash"] as const).map((label) => ({ label, value: sumBy(now.bills.filter((i) => i.mode === label), (i) => i.paid) })),
    score: clinicScorecard(branch, month, data.targets),
    categories: biggestFirst([...perCategory].map(([id, s]) => ({ id, label: id, ...s }))),
    doctors: biggestFirst(doctors.filter((d) => inFilter(d.branchId, branch)).map((d) => ({ id: d.id, label: d.name, value: 0, bills: 0, ...perDoctor.get(d.id) }))),
    branches: biggestFirst(openBranches.map((b) => ({ id: b.id, label: b.name, value: 0, bills: 0, ...perBranch.get(b.id), target: clinicScorecard(b.id, month, data.targets).lines[0] }))),
    busy: { hours: Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i), cells },
    patients: {
      total: patients.length,
      seen: perPatient.size,
      again: [...perPatient.values()].filter((n) => n > 1).length,
      treated: treated.size,
      withPackage: [...perPatient.keys()].filter((id) => withPackage.has(id)).length,
      toConvert: [...consulted].filter((id) => !withPackage.has(id)).length,
    },
    sources: ["Online", "WhatsApp", "Phone", "Walk-in"].map((label) => ({ label, value: active.filter((a) => a.source === label).length })),
    packages: {
      open: open.length,
      used: sumBy(open, (p) => p.usedSessions),
      total: sumBy(open, (p) => p.totalSessions),
      value: sumBy(open, (p) => Math.round((p.amount * (p.totalSessions - p.usedSessions)) / p.totalSessions)),
      lastSession: open.filter((p) => p.totalSessions - p.usedSessions === 1).length,
      /** Closest to their last session first. */
      next: open.map((p) => ({ ...p, left: p.totalSessions - p.usedSessions })).sort((a, b) => a.left - b.left || a.validTill.localeCompare(b.validTill)).slice(0, 8),
      ending: open.filter((p) => p.validTill <= addDays(TODAY, 30)).length,
      sold: packages.filter((p) => p.purchasedOn >= from && p.purchasedOn <= to).length,
    },
    loyalty: {
      balance: sumBy(patients, (p) => p.loyaltyPoints),
      earned: sumBy(points.filter((l) => l.type === "Earned"), (l) => l.points),
      used: sumBy(points.filter((l) => l.type === "Redeemed"), (l) => Math.abs(l.points)),
      top: [...patients].sort((a, b) => b.loyaltyPoints - a.loyaltyPoints).slice(0, 8),
      levels: TIERS.map((t) => ({ label: t.name, value: levels.get(t.name) ?? 0 })),
    },
    stock: {
      items: stock.length,
      value: sumBy(stock, (i) => availableStock(i, TODAY) * i.unitCost),
      short,
      out: stock.filter((i) => stockState(i, TODAY) === "Out of stock").length,
      expiring: stock.filter((i) => i.batches.some((b) => b.expiry >= TODAY && b.expiry <= soon)).length,
      expired: stock.filter((i) => expiredStock(i, TODAY) > 0).length,
      bestSeller: [...sold].sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined,
    },
    feedback: {
      count: now.reviews.length,
      stars: [5, 4, 3, 2, 1].map((n) => ({ stars: n, value: now.reviews.filter((f) => f.rating === n).length })),
      toApprove: reviews.filter((f) => f.status === "New").length,
      unhappy: now.reviews.filter((f) => f.rating <= 2).sort((a, b) => b.date.localeCompare(a.date))[0] as Feedback | undefined,
    },
    today: {
      states: [
        { label: "To come", value: on("Booked", "Confirmed") },
        { label: "Waiting", value: on("Arrived", "Waiting") },
        { label: "In session", value: on("In Session") },
        { label: "Done", value: on("Completed") },
        { label: "Missed", value: on("No Show") },
      ],
      waiting: on("Arrived", "Waiting"),
      unconfirmed: on("Booked"),
      // Waiting patients first, then the ones with the doctor, then the ones to come.
      list: [["Waiting", "Arrived"], ["In Session"], ["Booked", "Confirmed"]].flatMap((s) => today.filter((a) => s.includes(a.status))),
    },
    rooms: { total: rooms.length, busy: rooms.filter((s) => s === "busy").length, free: rooms.filter((s) => s === "free").length },
    team: { total: team.length, here: team.filter((a) => (a.status === "Present" || a.status === "Half Day") && !away.has(a.staffId)).length },
    messages: { total: messages.length, failed: messages.filter((m) => m.status === "Failed").length },
    storage: { used: sumBy(storage, usedBy), allotted: sumBy(storage, (s) => s.allotted), nearlyFull: storage.filter((s) => usedBy(s) / s.allotted >= 0.8).map((s) => s.branch.name) },
    /** Everything unpaid, however old. */
    owed: { bills: bills.filter((i) => i.total > i.paid).length, amount: sumInvoices(bills).pending },
  }
}
export type Dashboard = ReturnType<typeof buildDashboard>
