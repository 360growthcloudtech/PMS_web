import { appointments, type BranchFilter, branches, inBranch, inFilter, invoices, isSeveral, MARKET_BUCKETS, marketBucketFor, patients, staff, TODAY } from "@/lib/data"
import { addDays, dayDiff } from "@/lib/data/seed"
import type { MarketBucket } from "@/lib/types"

/** What one clinic should reach in a month. They stay in use until a later month gets its own. */
export interface ClinicTargets {
  /** `${branchId}:${month}` */
  id: string
  branchId: string
  /** "2026-10" */
  month: string
  collection: number
  sessions: number
  newCustomers: number
  existingCustomers: number
  /** Sales before discounts and GST. Products are the "Retail & Homecare" bucket. */
  buckets: Record<MarketBucket, number>
}

const PRODUCTS: MarketBucket = "Retail & Homecare"

const sample = (branchId: string, collection: number, sessions: number, newCustomers: number, existingCustomers: number, thousands: number[]): ClinicTargets => ({
  id: `${branchId}:2026-09`,
  branchId,
  month: "2026-09",
  collection,
  sessions,
  newCustomers,
  existingCustomers,
  buckets: Object.fromEntries(MARKET_BUCKETS.map((b, i) => [b, thousands[i] * 1000])) as Record<MarketBucket, number>,
})
/** Sample targets for the clinics that are open; the others have none yet. */
export const TARGETS: ClinicTargets[] = [
  sample("BR-MUM", 22_00_000, 650, 25, 240, [210, 75, 200, 225, 260, 45, 350, 110, 460, 240]),
  sample("BR-DEL", 34_00_000, 620, 25, 230, [180, 100, 220, 1650, 110, 50, 380, 90, 380, 240]),
  sample("BR-BLR", 30_00_000, 620, 25, 230, [250, 100, 100, 1450, 100, 50, 400, 90, 390, 240]),
]

/** The targets in use in a month: its own, or the last ones set before it. */
export const targetsFor = (all: ClinicTargets[], branchId: string, month: string) =>
  all.filter((t) => t.branchId === branchId && t.month <= month).sort((a, b) => b.month.localeCompare(a.month))[0] as ClinicTargets | undefined

const THIS_MONTH = TODAY.slice(0, 7)
export const nextMonth = (month: string, by = 1) => {
  const [y, m] = month.split("-").map(Number)
  const n = y * 12 + m - 1 + by
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`
}
/** Newest first: next month (to plan it), this one, and back to the first bill. */
export function targetMonths() {
  const first = invoices.reduce((d, i) => (i.date < d ? i.date : d), TODAY).slice(0, 7)
  const months: string[] = []
  for (let m = nextMonth(THIS_MONTH); m >= first; m = nextMonth(m, -1)) months.push(m)
  return months
}

export interface TargetLine {
  label: string
  money: boolean
  today: number
  done: number
  /** Missing when the clinic has no target for it. */
  target?: number
  /** Where the clinic should be by today, if every day counts the same. */
  expected?: number
  pct?: number
  /** Done against `expected`: below zero is behind. */
  gap?: number
  /** To reach the target in the days left. */
  perDay?: number
}

/** The targets of a zone, or of all branches, are those of its branches added up. */
function addedUp(filter: BranchFilter, month: string, all: ClinicTargets[]) {
  const list = branches.filter((b) => inFilter(b.id, filter)).flatMap((b) => targetsFor(all, b.id, month) ?? [])
  const total = (pick: (t: ClinicTargets) => number) => list.reduce((n, t) => n + pick(t), 0)
  if (!list.length) return undefined
  return {
    collection: total((t) => t.collection),
    sessions: total((t) => t.sessions),
    newCustomers: total((t) => t.newCustomers),
    existingCustomers: total((t) => t.existingCustomers),
    buckets: Object.fromEntries(MARKET_BUCKETS.map((b) => [b, total((t) => t.buckets[b])])) as Record<MarketBucket, number>,
  }
}

/** Results against targets for one branch, a zone or all branches. */
export function clinicScorecard(filter: BranchFilter, month: string, all: ClinicTargets[]) {
  const start = `${month}-01`
  const end = addDays(`${nextMonth(month)}-01`, -1)
  const days = dayDiff(end, start) + 1
  const elapsed = Math.min(days, Math.max(0, dayDiff(TODAY, start) + 1))
  const left = days - elapsed
  const target = addedUp(filter, month, all)

  const inMonth = (date: string) => date >= start && date <= end && date <= TODAY
  const bills = inBranch(invoices, filter).filter((i) => inMonth(i.date))
  const visits = inBranch(appointments, filter).filter((a) => inMonth(a.date) && a.status === "Completed")
  const registered = new Map(patients.map((p) => [p.id, p.registeredOn]))

  const line = (label: string, money: boolean, count: (day?: string) => number, goal?: number): TargetLine => {
    const done = count()
    const base = { label, money, done, today: month === THIS_MONTH ? count(TODAY) : 0 }
    if (!goal) return base
    const expected = Math.round((goal * elapsed) / days)
    return { ...base, target: goal, expected, pct: done / goal, gap: done - expected, perDay: left ? Math.ceil(Math.max(0, goal - done) / left) : undefined }
  }
  const on = <T extends { date: string }>(rows: T[], day?: string) => (day ? rows.filter((r) => r.date === day) : rows)
  const sales = (...buckets: MarketBucket[]) => (day?: string) =>
    on(bills, day)
      .flatMap((b) => b.items)
      .reduce((n, i) => n + (buckets.includes(marketBucketFor(i.description, i.category)) ? i.qty * i.rate : 0), 0)
  /** People, not visits. New ones registered in this month. */
  const customers = (kind: "new" | "existing" | "all") => (day?: string) =>
    [...new Set(on(visits, day).map((a) => a.patientId))].filter((id) => kind === "all" || (registered.get(id) ?? "") >= start === (kind === "new")).length

  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
  const treatments = MARKET_BUCKETS.filter((b) => b !== PRODUCTS)
  return {
    filter,
    several: isSeveral(filter),
    /** Open branches whose target is missing from the sum. */
    without: branches.filter((b) => b.status === "Active" && inFilter(b.id, filter) && !targetsFor(all, b.id, month)).map((b) => b.name),
    treatments: line("Treatments", true, sales(...treatments), target && treatments.reduce((n, b) => n + target.buckets[b], 0)),
    month,
    days,
    elapsed,
    left,
    current: month === THIS_MONTH,
    target,
    lines: [
      line("Collection", true, (day) => on(bills, day).reduce((n, b) => n + b.paid, 0), target?.collection),
      line("Sessions", false, (day) => on(visits, day).length, target?.sessions),
      line("Product sales", true, sales(PRODUCTS), target?.buckets[PRODUCTS]),
      line("New customers", false, customers("new"), target?.newCustomers),
      line("Existing customers", false, customers("existing"), target?.existingCustomers),
      line("All customers", false, customers("all"), target && target.newCustomers + target.existingCustomers),
    ],
    buckets: MARKET_BUCKETS.map((b) => line(b, true, sales(b), target?.buckets[b])),
    netRevenue: bills.reduce((n, b) => n + b.total - b.gstAmount, 0),
    hours: visits.reduce((n, a) => n + minutes(a.end) - minutes(a.start), 0) / 60,
    team: staff.filter((s) => inFilter(s.branchId, filter) && (s.role === "doctor" || s.role === "therapist")).length,
  }
}
export type Scorecard = ReturnType<typeof clinicScorecard>
