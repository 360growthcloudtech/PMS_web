"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import {
  Activity,
  BadgePercent,
  Banknote,
  Boxes,
  CalendarCheck,
  CalendarDays,
  CalendarX2,
  ChartColumn,
  ChartPie,
  Clock,
  CreditCard,
  DoorOpen,
  FileSpreadsheet,
  FileText,
  Hourglass,
  IndianRupee,
  Layers,
  type LucideIcon,
  Map as MapIcon,
  Package,
  Pencil,
  Receipt,
  Smartphone,
  Stethoscope,
  Target,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
  Wrench,
} from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { BranchScopeSelect } from "@/components/branch-scope-select"
import { DonutChart, RevenueTrendChart, SimpleBarChart } from "@/components/charts"
import { DataGrid, type DataGridProps } from "@/components/data-grid"
import { DateRangeFilter, rangeDays, type DateRangeValue } from "@/components/date-range-filter"
import { dateFormatter, inrFormatter, ProgressCell } from "@/components/grid-cells"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TargetsDialog } from "@/components/modules/admin/targets-dialog"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { OneScreen, Pane, Segments, TONES } from "@/components/workbench"
import {
  addDays,
  appointments,
  branchName,
  doctorUtilisationAndSegments,
  filterName,
  inBranch,
  inFilter,
  invoices,
  isSeveral,
  MARKET_BUCKETS,
  marketBucketFor,
  misReport,
  packages,
  procedures,
  productSalesReport,
  revenueByDay,
  revenueByDoctor,
  staff,
  therapistHoursUtilisation,
  therapistServiceUtilisation,
  TODAY,
  zoneFilter,
  ZONES,
} from "@/lib/data"
import { formatDateShort, formatINRCompact, formatMonth, formatNumber, formatPercent, weekday } from "@/lib/format"
import { roomUtilisation } from "@/lib/rooms"
import { clinicScorecard, type ClinicTargets, type Scorecard, type TargetLine, targetMonths } from "@/lib/targets"
import type { Branch, Zone } from "@/lib/types"
import { cn } from "@/lib/utils"

// ---------------------------------------------------------------------------
// Data: every report for the chosen branch and dates
// ---------------------------------------------------------------------------
const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((n, r) => n + pick(r), 0)
const ratio = (part: number, whole: number) => (whole ? part / whole : 0)
const top = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce<T | undefined>((best, r) => (!best || pick(r) > pick(best) ? r : best), undefined)
const oneDecimal = (n: number) => Math.round(n * 10) / 10
const MIS_LEVELS = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "daily", label: "Daily" },
  { value: "hourly", label: "Hourly" },
] as const
type MisLevel = (typeof MIS_LEVELS)[number]["value"]

/** What was sold, before payments: by category or by market bucket. */
function salesBy(items: { category: string; description: string; qty: number; rate: number }[], key: (i: (typeof items)[number]) => string, names: readonly string[] = []) {
  const rows = new Map<string, { name: string; qty: number; sales: number }>(names.map((name) => [name, { name, qty: 0, sales: 0 }]))
  for (const i of items) {
    const row = rows.get(key(i)) ?? { name: key(i), qty: 0, sales: 0 }
    row.qty += i.qty
    row.sales += i.qty * i.rate
    rows.set(row.name, row)
  }
  const total = sum([...rows.values()], (r) => r.sales)
  return [...rows.values()].map((r) => ({ ...r, share: ratio(r.sales, total) })).sort((a, b) => b.sales - a.sales)
}

function useReports(branch: string, from: string, to: string, days: number) {
  return useMemo(() => {
    const daily = revenueByDay(branch, days, to, from)
    const money = { cash: sum(daily, (d) => d.cash), card: sum(daily, (d) => d.card), upi: sum(daily, (d) => d.upi), pending: sum(daily, (d) => d.pending), total: sum(daily, (d) => d.total) }

    const items = inBranch(invoices, branch)
      .filter((i) => i.date >= from && i.date <= to)
      .flatMap((i) => i.items)
    const visits = new Map(revenueByDoctor(branch, from, to).map((d) => [d.doctorId, d.visits]))
    const doctors = doctorUtilisationAndSegments(branch, from, to)
      .map((d) => ({ ...d, visits: visits.get(d.doctorId) ?? 0, average: Math.round(ratio(d.totalRevenue, visits.get(d.doctorId) ?? 0)) }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)

    const booked = inBranch(appointments, branch).filter((a) => a.date >= from && a.date <= to)
    const missed = (list: typeof booked) => {
      const noShow = list.filter((a) => a.status === "No Show").length
      return { total: list.length, noShow, cancelled: list.filter((a) => a.status === "Cancelled").length, rate: ratio(noShow, list.length) }
    }

    return {
      branch,
      from,
      to,
      daily,
      money,
      categories: salesBy(items, (i) => i.category),
      buckets: salesBy(items, (i) => marketBucketFor(i.description, i.category as Parameters<typeof marketBucketFor>[1]), MARKET_BUCKETS),
      doctors,
      therapists: therapistHoursUtilisation(branch, days, from, to),
      services: therapistServiceUtilisation(branch, days, from, to),
      rooms: roomUtilisation(appointments, branch, from, to, days),
      products: productSalesReport(branch, from, to),
      visits: { ...missed(booked), completed: booked.filter((a) => a.status === "Completed").length },
      missedByDoctor: inBranch(
        staff.filter((s) => s.role === "doctor"),
        branch
      ).map((d) => ({ doctor: d.name, ...missed(booked.filter((a) => a.doctorId === d.id)) })),
      missedByDay: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({ day, ...missed(booked.filter((a) => weekday(a.date) === day)) })),
      packages: procedures
        .map((p) => {
          const own = inBranch(packages, branch).filter((x) => x.procedureId === p.id)
          return {
            procedure: p.name,
            packages: own.length,
            sold: sum(own, (x) => x.totalSessions),
            used: sum(own, (x) => x.usedSessions),
            balance: sum(own, (x) => x.totalSessions - x.usedSessions),
            value: Math.round(sum(own, (x) => (x.amount / x.totalSessions) * (x.totalSessions - x.usedSessions))),
          }
        })
        .filter((r) => r.packages > 0)
        .sort((a, b) => b.value - a.value),
      bills: inBranch(invoices, branch).filter((i) => i.date >= from && i.date <= to).length,
    }
  }, [branch, days, from, to])
}
type Data = ReturnType<typeof useReports> & { card: Scorecard; zones: ZoneRow[]; whole: Scorecard }
type Row<K extends keyof Data> = Data[K] extends (infer R)[] ? R : never

// ---------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------
type Tone = keyof typeof TONES
interface Kpi {
  label: string
  value: React.ReactNode
  /** Small figure beside the value. */
  extra?: string
  icon: LucideIcon
  tone: Tone
}

function KpiStrip({ items }: { items: Kpi[] }) {
  return (
    <dl className="flex min-w-0 flex-1 overflow-x-auto rounded-2xl border bg-card shadow-xs max-xl:basis-full lg:h-13 lg:divide-x">
      {items.map(({ label, value, extra, icon: Icon, tone }) => (
        <div key={label} className="flex min-w-fit flex-1 items-center gap-2 px-3 py-1.5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="flex flex-col-reverse whitespace-nowrap">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-base leading-tight font-semibold">
              {value}
              {extra && <span className="ml-1.5 text-xs font-medium text-muted-foreground">{extra}</span>}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  )
}

/** Bars with their figures written out. The rows spread over the height they get. */
function BarList({ rows, max, columns }: { /** Side by side where there is room, for a list across the page. */ columns?: string; rows: { label: string; value: number; text: string; note?: string }[]; /** What a full bar stands for; the largest value if not given. */ max?: number }) {
  const full = max ?? Math.max(1, ...rows.map((r) => r.value))
  if (!rows.length) return <p className="p-6 text-center text-[13px] text-muted-foreground">Nothing in these dates.</p>
  return (
    <ul className={cn("min-h-full gap-2", columns ? cn("grid content-around gap-x-6", columns) : "flex flex-col justify-around")}>
      {rows.map((r) => (
        <li key={r.label} className="min-w-0 text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate font-medium" title={r.label}>
              {r.label}
            </span>
            <span className="shrink-0 tabular-nums">
              {r.note && <span className="mr-2 text-xs text-muted-foreground">{r.note}</span>}
              <b className="font-semibold">{r.text}</b>
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-primary/15" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (r.value / full) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

const GRID: GridOptions = {
  rowHeight: 36,
  headerHeight: 34,
  pagination: false,
  tooltipShowDelay: 300,
  getRowClass: (p) => (p.node.rowPinned ? "bg-muted! font-semibold" : undefined),
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 95, cellStyle: { lineHeight: "34px" } },
}

/** The table of a report. All rows scroll in one list; the total stays in view. */
function ReportTable<T>({ title, name, className, ...props }: { title: string; name: string } & Omit<DataGridProps<T>, "title" | "exportName">) {
  const fake = (type: string) => toast.success(`${name}.${type} generated`, { description: "Server-side export in the full build" })
  return (
    <DataGrid<T>
      fill
      gridOptions={GRID as GridOptions<T>}
      exportName={name}
      className={cn("gap-2 lg:min-h-52 [&_button]:text-[13px]! [&_input]:text-[13px]!", className)}
      title={<h2 className="mr-1 text-sm font-semibold">{title}</h2>}
      toolbar={
        <>
          <Button variant="outline" size="sm" onClick={() => fake("xlsx")}>
            <FileSpreadsheet /> Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => fake("pdf")}>
            <FileText /> PDF
          </Button>
        </>
      }
      {...props}
    />
  )
}

function Picker({ label, value, options, onChange, className }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className={cn("text-[13px]!", className)} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const branchCol = (branch: string) => ({ field: "branchId" as const, headerName: "Branch", valueFormatter: (p: { value: string }) => (p.value ? branchName(p.value) : ""), hide: !isSeveral(branch), minWidth: 130 })
const inr = { valueFormatter: inrFormatter }
const count = { valueFormatter: (p: { value: number | null }) => (p.value == null ? "" : formatNumber(p.value)) }
const share = { cellRenderer: ProgressCell, minWidth: 140 }

const STACK = "flex min-h-0 min-w-0 flex-1 flex-col gap-3"
const SIDE = "grid min-w-0 flex-1 gap-3 max-xl:flex-none xl:min-h-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]"
const CHART = "h-full min-h-44 w-full"

// ---------------------------------------------------------------------------
// The reports
// ---------------------------------------------------------------------------
const DAY_COLS: ColDef<Row<"daily">>[] = [
  { field: "date", valueFormatter: (p) => (p.node?.rowPinned ? "Total" : `${weekday(p.value)}, ${dateFormatter(p)}`), sort: "desc", pinned: "left", minWidth: 145 },
  { field: "upi", headerName: "UPI", ...inr },
  { field: "card", ...inr },
  { field: "cash", ...inr },
  { field: "total", headerName: "Collected", ...inr, cellClass: "font-semibold" },
  { field: "pending", ...inr, cellClass: (p) => (p.value > 0 ? "text-rose-600 dark:text-rose-400" : "") },
]
function DailyView({ d }: { d: Data }) {
  const total = useMemo(() => ({ date: d.to, ...d.money }), [d.to, d.money])
  return (
    <div className={STACK}>
      <Pane icon={TrendingUp} title="Daily collections by mode" note="UPI, card and cash collected, with what is still pending on top" className="h-72 shrink-0 lg:h-[42%]" bodyClassName="p-2">
        <RevenueTrendChart data={d.daily} showPending className={CHART} />
      </Pane>
      <ReportTable title="Day by day" name="day-wise-billing" rowData={d.daily} columnDefs={DAY_COLS} totalRow={total} hideSearch />
    </div>
  )
}

const CATEGORY_COLS: ColDef<Row<"categories">>[] = [
  { field: "name", headerName: "Category", pinned: "left", minWidth: 130 },
  { field: "qty", headerName: "Items sold", ...count },
  { field: "sales", ...inr, sort: "desc" },
  { field: "share", ...share },
]
function CategoryView({ d }: { d: Data }) {
  const sales = sum(d.categories, (c) => c.sales)
  const total = useMemo(() => ({ name: "Total", qty: sum(d.categories, (c) => c.qty), sales, share: sales ? 1 : 0 }), [d.categories, sales])
  return (
    <div className={SIDE}>
      <Pane icon={ChartPie} title="Sales by category" note="Before discounts and GST" bodyClassName="flex">
        <DonutChart data={d.categories.map((c) => ({ name: c.name, sales: c.sales }))} nameKey="name" valueKey="sales" centerLabel="Gross sales" centerValue={formatINRCompact(sales)} className="min-h-64 w-full flex-1" />
      </Pane>
      <div className={STACK}>
        <ReportTable title="Category breakdown" name="category-sales" className="lg:max-xl:h-96 lg:max-xl:flex-none xl:flex-[1.45]" rowData={d.categories} columnDefs={CATEGORY_COLS} totalRow={total} hideSearch />
        <Pane icon={Layers} tone="violet" title="Sales by market bucket" note="The same sales in the 10 market buckets" className="max-xl:shrink-0 xl:flex-1">
          <BarList columns="sm:grid-cols-2" rows={d.buckets.map((b) => ({ label: b.name, value: b.sales, text: formatINRCompact(b.sales), note: `${b.qty} sold · ${formatPercent(b.share)}` }))} />
        </Pane>
      </div>
    </div>
  )
}

function ProductsView({ d }: { d: Data }) {
  const cols = useMemo<ColDef<Row<"products">>[]>(
    () => [
      { field: "product", width: 225, flex: 0, pinned: "left" },
      branchCol(d.branch),
      { field: "units", headerName: "Units sold" },
      { field: "avgRate", headerName: "Unit price", ...inr },
      { field: "gstAmount", headerName: "GST", ...inr },
      { field: "revenue", headerName: "Total sales", ...inr, sort: "desc", cellClass: "font-semibold" },
    ],
    [d.branch]
  )
  const total = useMemo(() => ({ product: "Total", units: sum(d.products, (p) => p.units), gstAmount: sum(d.products, (p) => p.gstAmount), revenue: sum(d.products, (p) => p.revenue) }), [d.products])
  const best = productTotals(d.products)
  return (
    <div className={STACK}>
      <Pane icon={Boxes} tone="teal" title="Best-selling products" note="By sales, all chosen branches together" className="shrink-0 lg:max-h-[48%]">
        <BarList columns="md:grid-cols-2" rows={best.slice(0, 12).map((p) => ({ label: p.product, value: p.revenue, text: formatINRCompact(p.revenue), note: `${p.units} units` }))} />
      </Pane>
      <ReportTable title="Product sales" name="product-sales" rowData={d.products} columnDefs={cols} totalRow={total} searchPlaceholder="Search product…" />
    </div>
  )
}
/** One row per product; with all branches shown the report has one per branch. */
function productTotals(rows: Row<"products">[]) {
  const map = new Map<string, { product: string; units: number; revenue: number }>()
  for (const r of rows) {
    const t = map.get(r.product) ?? { product: r.product, units: 0, revenue: 0 }
    t.units += r.units
    t.revenue += r.revenue
    map.set(r.product, t)
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue)
}

/** "2026-09-13" → "13 Sep", "09-13 to 09-19" → "13 Sep to 19 Sep" */
const periodText = (period: string) => period.replace(/(?:\d{4}-)?(\d\d)-(\d\d)/g, (_, m, day) => formatDateShort(`2026-${m}-${day}`))
const MIS_COLS: ColDef<ReturnType<typeof misReport>[number]>[] = [
  { field: "period", minWidth: 150, pinned: "left", sortable: false, valueFormatter: (p) => periodText(p.value ?? "") },
  { field: "appointments", ...count },
  { field: "completed", ...count },
  { field: "invoices", headerName: "Bills", ...count },
  { field: "avgTicket", headerName: "Average bill", ...inr },
  { field: "revenue", ...inr, cellClass: "font-semibold" },
]
function MisView({ d, level, onLevel }: { d: Data; level: MisLevel; onLevel: (l: MisLevel) => void }) {
  const rows = useMemo(() => misReport(d.branch, level, d.from, d.to), [d.branch, level, d.from, d.to])
  const total = useMemo(() => {
    const bills = sum(rows, (r) => r.invoices)
    const revenue = sum(rows, (r) => r.revenue)
    return { period: "Total", appointments: sum(rows, (r) => r.appointments), completed: sum(rows, (r) => r.completed), invoices: bills, revenue, avgTicket: Math.round(ratio(revenue, bills)) }
  }, [rows])
  return (
    <div className={STACK}>
      <Pane
        icon={ChartColumn}
        title={`${MIS_LEVELS.find((l) => l.value === level)!.label} revenue`}
        note={level === "hourly" ? "By the hour of the appointment, at the list price of the treatment" : "Collected in each period"}
        actions={<Segments label="Period" options={MIS_LEVELS} value={level} onChange={onLevel} />}
        className="h-72 shrink-0 lg:h-[42%]"
        bodyClassName="p-2"
      >
        <SimpleBarChart data={rows.map((r) => ({ period: periodText(r.period), revenue: r.revenue }))} xKey="period" className={CHART} bars={[{ key: "revenue", label: "Revenue" }]} />
      </Pane>
      <ReportTable title="MIS report" name={`mis-${level}`} rowData={rows} columnDefs={MIS_COLS} totalRow={total} hideSearch />
    </div>
  )
}

function DoctorsView({ d }: { d: Data }) {
  const cols = useMemo<ColDef<Row<"doctors">>[]>(
    () => [
      { field: "doctor", minWidth: 170, pinned: "left" },
      branchCol(d.branch),
      { field: "totalRevenue", headerName: "Total sales", ...inr, sort: "desc", cellClass: "font-semibold", minWidth: 125 },
      { field: "visits", headerName: "Billed visits", ...count, minWidth: 105 },
      { field: "average", headerName: "Avg / visit", ...inr, minWidth: 105 },
      { field: "availableHours", headerName: "Available hrs", ...count, minWidth: 110 },
      { field: "bookedHours", headerName: "Booked hrs", minWidth: 105 },
      { field: "utilisation", ...share },
      ...MARKET_BUCKETS.map((b) => ({ colId: b, headerName: b, headerTooltip: b, valueGetter: (p: { data?: object }) => Number((p.data as Record<string, unknown> | undefined)?.[b] ?? 0), ...inr, minWidth: 150 })),
    ],
    [d.branch]
  )
  const total = useMemo(() => {
    const available = sum(d.doctors, (x) => x.availableHours)
    const booked = oneDecimal(sum(d.doctors, (x) => x.bookedHours))
    const revenue = sum(d.doctors, (x) => x.totalRevenue)
    const visits = sum(d.doctors, (x) => x.visits)
    const buckets = Object.fromEntries(MARKET_BUCKETS.map((b) => [b, sum(d.doctors, (x) => Number((x as unknown as Record<string, number>)[b]))]))
    return { doctor: "Total", totalRevenue: revenue, visits, average: Math.round(ratio(revenue, visits)), availableHours: available, bookedHours: booked, utilisation: ratio(booked, available), ...buckets }
  }, [d.doctors])
  return (
    <div className={STACK}>
      <div className="grid min-h-0 shrink-0 gap-3 md:grid-cols-2 lg:h-[45%]">
        <Pane icon={IndianRupee} tone="emerald" title="Sales by doctor" note="Collected on their bills">
          <BarList rows={d.doctors.map((x) => ({ label: x.doctor, value: x.totalRevenue, text: formatINRCompact(x.totalRevenue), note: `${x.visits} visits` }))} />
        </Pane>
        <Pane icon={Activity} tone="sky" title="Doctor utilisation" note="Booked hours of the hours available">
          <BarList max={1} rows={[...d.doctors].sort((a, b) => b.utilisation - a.utilisation).map((x) => ({ label: x.doctor, value: x.utilisation, text: formatPercent(x.utilisation), note: `${x.bookedHours} of ${x.availableHours} hrs` }))} />
        </Pane>
      </div>
      <ReportTable title="Sales in the 10 market buckets" name="doctor-utilisation-segments" rowData={d.doctors} columnDefs={cols} totalRow={total} searchPlaceholder="Search doctor…" />
    </div>
  )
}

function TherapistsView({ d }: { d: Data }) {
  const hourCols = useMemo<ColDef<Row<"therapists">>[]>(
    () => [
      { field: "therapist", minWidth: 150, pinned: "left" },
      branchCol(d.branch),
      { field: "availableHours", headerName: "Available hrs", ...count, minWidth: 110 },
      { field: "bookedHours", headerName: "Booked hrs" },
      { field: "workedHours", headerName: "Worked hrs" },
      { field: "sessions" },
      { field: "utilisation", ...share, minWidth: 170, sort: "desc" },
    ],
    [d.branch]
  )
  const serviceCols = useMemo<ColDef<Row<"services">>[]>(
    () => [
      { field: "therapist", minWidth: 150, pinned: "left" },
      branchCol(d.branch),
      { field: "service", minWidth: 220, flex: 1.6 },
      { field: "category" },
      { field: "sessions" },
      { field: "hours", headerName: "Time (hrs)", sort: "desc" },
    ],
    [d.branch]
  )
  const hourTotal = useMemo(() => {
    const available = oneDecimal(sum(d.therapists, (t) => t.availableHours))
    const booked = oneDecimal(sum(d.therapists, (t) => t.bookedHours))
    return { therapist: "Total", availableHours: available, bookedHours: booked, workedHours: oneDecimal(sum(d.therapists, (t) => t.workedHours)), sessions: sum(d.therapists, (t) => t.sessions), utilisation: ratio(booked, available) }
  }, [d.therapists])
  const serviceTotal = useMemo(() => ({ therapist: "Total", sessions: sum(d.services, (s) => s.sessions), hours: oneDecimal(sum(d.services, (s) => s.minutes) / 60) }), [d.services])
  return (
    <div className={STACK}>
      <ReportTable title="Hours" name="therapist-hours-utilisation" className="lg:flex-[1.3]" rowData={d.therapists} columnDefs={hourCols} totalRow={hourTotal} hideSearch />
      <ReportTable title="By service" name="therapist-service-utilisation" rowData={d.services} columnDefs={serviceCols} totalRow={serviceTotal} searchPlaceholder="Search therapist or service…" />
    </div>
  )
}

const MISSED_COLS: ColDef<Row<"missedByDoctor">>[] = [
  { field: "doctor", minWidth: 170, pinned: "left" },
  { field: "total", headerName: "Appointments", ...count, minWidth: 115 },
  { field: "noShow", headerName: "No-shows" },
  { field: "cancelled" },
  { field: "rate", headerName: "No-show rate", valueFormatter: (p) => formatPercent(p.value, 1), sort: "desc", cellClass: "font-semibold", minWidth: 115 },
]
function NoShowView({ d }: { d: Data }) {
  const total = useMemo(() => ({ doctor: "Total", total: sum(d.missedByDoctor, (r) => r.total), noShow: sum(d.missedByDoctor, (r) => r.noShow), cancelled: sum(d.missedByDoctor, (r) => r.cancelled), rate: ratio(sum(d.missedByDoctor, (r) => r.noShow), sum(d.missedByDoctor, (r) => r.total)) }), [d.missedByDoctor])
  return (
    <div className={STACK}>
      <Pane icon={CalendarX2} tone="rose" title="No-show rate by weekday" note="Missed appointments of all that were booked" className="h-72 shrink-0 lg:h-[42%]" bodyClassName="p-2">
        <SimpleBarChart data={d.missedByDay.map((r) => ({ day: r.day, rate: r.rate * 100 }))} xKey="day" className={CHART} bars={[{ key: "rate", label: "No-show rate", color: "var(--chart-4)" }]} valueFormatter={(v) => `${Number(v.toFixed(1))}%`} />
      </Pane>
      <ReportTable title="By doctor" name="no-show" rowData={d.missedByDoctor} columnDefs={MISSED_COLS} totalRow={total} searchPlaceholder="Search doctor…" />
    </div>
  )
}

function RoomsView({ d }: { d: Data }) {
  const cols = useMemo<ColDef<Row<"rooms">>[]>(
    () => [
      { field: "room", minWidth: 150, pinned: "left" },
      branchCol(d.branch),
      { field: "type", minWidth: 120 },
      { field: "bookings", ...count },
      { field: "hours", headerName: "Hours booked", ...count, minWidth: 110 },
      { field: "utilisation", ...share, sort: "desc" },
      { field: "status", headerName: "Condition", minWidth: 140, valueFormatter: (p) => (!p.value ? "" : p.value === "Maintenance" ? "Maintenance" : "In use"), cellClass: (p) => (p.value === "Maintenance" ? "text-amber-700 dark:text-amber-300" : "") },
    ],
    [d.branch]
  )
  const types = [...new Set(d.rooms.map((r) => r.type))]
    .map((type) => {
      const own = d.rooms.filter((r) => r.type === type)
      return { label: type, value: ratio(sum(own, (r) => r.utilisation), own.length), rooms: own.length, bookings: sum(own, (r) => r.bookings) }
    })
    .sort((a, b) => b.value - a.value)
  const total = useMemo(() => ({ room: "Total", bookings: sum(d.rooms, (r) => r.bookings), hours: oneDecimal(sum(d.rooms, (r) => r.hours)), utilisation: ratio(sum(d.rooms, (r) => r.utilisation), d.rooms.length) }), [d.rooms])
  return (
    <div className={STACK}>
      <Pane icon={DoorOpen} tone="amber" title="By type of room" note="Booked share of opening hours, 9 AM to 8 PM every day" className="shrink-0 lg:max-h-[48%]">
        <BarList columns="md:grid-cols-2 xl:grid-cols-3" max={1} rows={types.map((t) => ({ label: t.label, value: t.value, text: formatPercent(t.value), note: `${t.rooms} rooms · ${formatNumber(t.bookings)} bookings` }))} />
      </Pane>
      <ReportTable title="Rooms and OT" name="room-utilisation" rowData={d.rooms} columnDefs={cols} totalRow={total} searchPlaceholder="Search room…" />
    </div>
  )
}

const PACKAGE_COLS: ColDef<Row<"packages">>[] = [
  { field: "procedure", width: 250, flex: 0, pinned: "left" },
  { field: "packages" },
  { field: "sold", headerName: "Sessions sold", minWidth: 110 },
  { field: "used", headerName: "Sessions used", minWidth: 115 },
  { field: "balance", headerName: "Balance", cellClass: "font-semibold" },
  { field: "value", headerName: "Unused value", ...inr, sort: "desc", minWidth: 115 },
]
const packageTotals = (rows: Row<"packages">[]) => ({ packages: sum(rows, (r) => r.packages), sold: sum(rows, (r) => r.sold), used: sum(rows, (r) => r.used), balance: sum(rows, (r) => r.balance), value: sum(rows, (r) => r.value) })
function PackagesView({ d }: { d: Data }) {
  const total = useMemo(() => ({ procedure: "Total", ...packageTotals(d.packages) }), [d.packages])
  return (
    <div className={STACK}>
      <Pane icon={Package} tone="violet" title="Sessions used" note="Of the sessions sold in packages" className="shrink-0 lg:max-h-[48%]">
        <BarList columns="md:grid-cols-2" max={1} rows={d.packages.map((p) => ({ label: p.procedure, value: ratio(p.used, p.sold), text: formatPercent(ratio(p.used, p.sold)), note: `${p.used} of ${p.sold}` }))} />
      </Pane>
      <ReportTable title="Package balance today" name="package-balance" rowData={d.packages} columnDefs={PACKAGE_COLS} totalRow={total} searchPlaceholder="Search procedure…" />
    </div>
  )
}

const amount = (l: Pick<TargetLine, "money">, n: number) => (l.money ? formatINRCompact(n) : formatNumber(n))

/** Share of the target reached; the line marks where the clinic should be by today. */
function TargetBar({ line, card }: { line: TargetLine; card: Scorecard }) {
  if (line.pct === undefined) return <span className="text-xs text-muted-foreground">No target</span>
  return (
    <span className="flex items-center gap-2">
      <span className="relative block h-2 flex-1 rounded-full bg-primary/15">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, line.pct * 100)}%` }} />
        {card.current && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-foreground" style={{ left: `${(card.elapsed / card.days) * 100}%` }} title={`Should be at ${formatPercent(card.elapsed / card.days)} by today`} />}
      </span>
      <b className="w-10 text-right font-semibold tabular-nums">{formatPercent(line.pct)}</b>
    </span>
  )
}

/** Before the month is over: against where it should be by today. After it: against the target. */
function Pace({ line, card }: { line: TargetLine; card: Scorecard }) {
  if (line.gap === undefined || !card.elapsed) return <span className="text-muted-foreground">–</span>
  if (!line.gap) return <span className="font-medium">{card.left ? "On track" : "Reached"}</span>
  const behind = line.gap < 0
  return (
    <span className={cn("font-medium whitespace-nowrap", behind ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400")}>
      {amount(line, Math.abs(line.gap))} {behind ? (card.left ? "behind" : "short") : card.left ? "ahead" : "over"}
    </span>
  )
}

/** A zone, or one of its branches in the row below it. */
interface ZoneRow {
  id: string
  name: string
  zone: Zone
  branches?: number
  card: Scorecard
}
function zoneRows(branchList: Branch[], filter: string, month: string, targets: ClinicTargets[]): ZoneRow[] {
  const shown = ZONES.filter((z) => filter === "all" || branchList.some((b) => b.zone === z && inFilter(b.id, filter)))
  return shown.flatMap((zone) => {
    const own = branchList.filter((b) => b.zone === zone)
    return [
      { id: zoneFilter(zone), name: `${zone} zone`, zone, branches: own.length, card: clinicScorecard(zoneFilter(zone), month, targets) },
      ...own.map((b) => ({ id: b.id, name: b.name, zone, card: clinicScorecard(b.id, month, targets) })),
    ]
  })
}

const ZONE_METRICS: { label: string; line: (card: Scorecard) => TargetLine }[] = [
  { label: "Collection", line: (c) => c.lines[0] },
  { label: "Treatments", line: (c) => c.treatments },
  { label: "Products", line: (c) => c.lines[2] },
  { label: "Sessions", line: (c) => c.lines[1] },
  { label: "Customers", line: (c) => c.lines[5] },
]
const ZONE_GRID: GridOptions<ZoneRow> = {
  ...(GRID as GridOptions<ZoneRow>),
  rowHeight: 50,
  getRowClass: (p) => (p.node.rowPinned ? "bg-muted!" : p.data?.branches === undefined ? undefined : "bg-primary/5!"),
  // Sorting would pull the branches away from their zone.
  defaultColDef: { sortable: false, resizable: true, flex: 1, minWidth: 150 },
}
function ZoneNameCell({ data }: ICellRendererParams<ZoneRow>) {
  if (!data) return null
  const isBranch = data.branches === undefined
  const missing = data.card.without.length
  return (
    <div className={cn("flex h-full items-center gap-2.5 leading-tight", isBranch && "pl-7")}>
      {!isBranch && (
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES.blue)}>
          <MapIcon className="size-4" aria-hidden />
        </span>
      )}
      <span className="min-w-0">
        <span className={cn("block truncate", isBranch ? "font-medium" : "font-semibold")}>{data.name}</span>
        {!isBranch && (
          <span className="block truncate text-[11px] text-muted-foreground">
            {data.branches === 1 ? "1 branch" : `${data.branches} branches`}
            {missing > 0 && ` · ${missing} without targets`}
          </span>
        )}
      </span>
    </div>
  )
}
function ZoneMetricCell({ line, card }: { line: TargetLine; card: Scorecard }) {
  return (
    <div className="flex h-full flex-col justify-center gap-1 text-xs leading-tight">
      <span className="truncate tabular-nums">
        <b className="text-[13px] font-semibold">{amount(line, line.done)}</b>
        {line.target !== undefined && <span className="text-muted-foreground"> of {amount(line, line.target)}</span>}
      </span>
      <TargetBar line={line} card={card} />
    </div>
  )
}
const ZONE_COLS: ColDef<ZoneRow>[] = [
  { field: "name", headerName: "Zone and branch", width: 240, flex: 0, pinned: "left", cellRenderer: ZoneNameCell },
  ...ZONE_METRICS.flatMap(({ label, line }): ColDef<ZoneRow>[] => [
    { colId: label, headerName: label, valueGetter: (p) => p.data && line(p.data.card).done, cellRenderer: ({ data }: ICellRendererParams<ZoneRow>) => data && <ZoneMetricCell line={line(data.card)} card={data.card} /> },
    // Only in the CSV.
    { colId: `${label} target`, headerName: `${label} target`, hide: true, context: { exportHidden: true }, valueGetter: (p) => p.data && line(p.data.card).target },
  ]),
]
function ZonesView({ d, onOpen }: { d: Data; onOpen: (filter: string) => void }) {
  const several = d.zones.filter((z) => z.branches !== undefined).length > 1
  const total = useMemo(() => (several ? { id: "all", name: "All zones", branches: d.zones.filter((z) => z.branches === undefined).length, card: d.whole } : undefined), [several, d.zones, d.whole])
  return (
    <div className={STACK}>
      <ReportTable title={`Zones and their branches, ${formatMonth(d.whole.month)}`} name={`zones-${d.whole.month}`} rowData={d.zones} columnDefs={ZONE_COLS} totalRow={total} gridOptions={ZONE_GRID} onRowClicked={(z) => onOpen(z.id)} hideSearch />
    </div>
  )
}

function ScorecardView({ card, onTargets }: { card: Scorecard; onTargets: () => void }) {
  const cols = useMemo<ColDef<TargetLine>[]>(
    () => [
      { field: "label", headerName: "Market bucket", width: 235, flex: 0, pinned: "left" },
      { field: "today", ...inr, hide: !card.current },
      { field: "done", headerName: card.left ? "Month so far" : "Sales", ...inr, cellClass: "font-semibold", minWidth: 115 },
      { field: "target", ...inr },
      { field: "pct", headerName: "Achieved", minWidth: 170, flex: 1.5, cellRenderer: ({ data }: ICellRendererParams<TargetLine>) => data && <TargetBar line={data} card={card} /> },
      { field: "gap", headerName: card.left ? "Pace" : "Result", minWidth: 130, cellRenderer: ({ data }: ICellRendererParams<TargetLine>) => data && <Pace line={data} card={card} /> },
      { field: "perDay", headerName: "Needed a day", headerTooltip: "To reach the target in the days left", ...inr, minWidth: 115, hide: !card.left },
    ],
    [card]
  )
  const total = useMemo<TargetLine>(() => {
    const all = (pick: (l: TargetLine) => number | undefined) => sum(card.buckets, (l) => pick(l) ?? 0)
    const base = { label: "Total", money: true, today: all((l) => l.today), done: all((l) => l.done) }
    const target = all((l) => l.target)
    if (!target) return base
    return { ...base, target, pct: ratio(base.done, target), gap: base.done - Math.round((target * card.elapsed) / card.days), perDay: card.left ? Math.ceil(Math.max(0, target - base.done) / card.left) : undefined }
  }, [card])
  return (
    <div className={STACK}>
      <Pane
        icon={Target}
        tone="rose"
        title={`${filterName(card.filter)}: targets for ${formatMonth(card.month)}`}
        note={!card.target ? (card.several ? "None of these branches has targets yet" : "No targets set for this branch yet") : card.without.length ? `Branches added up. No targets yet for ${card.without.join(", ")}.` : card.current ? `Day ${card.elapsed} of ${card.days}. The line on each bar is where the clinic should be by today.` : card.elapsed ? "The month is over" : "The month has not started"}
        actions={
          card.several ? (
            <p className="text-xs text-muted-foreground">Choose one branch to change its targets</p>
          ) : (
            <Button size="sm" className="text-[13px]!" variant={card.target ? "outline" : "default"} onClick={onTargets}>
              <Pencil /> {card.target ? "Change targets" : "Set targets"}
            </Button>
          )
        }
        className="shrink-0"
        bodyClassName="overflow-x-auto p-0"
      >
        <table className="w-full min-w-[46rem] text-[13px]">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr className="[&>th]:px-3 [&>th]:py-1.5 [&>th]:font-medium">
              <th scope="col">Goal</th>
              {card.current && <th scope="col">Today</th>}
              <th scope="col">{card.left ? "Month so far" : "Done"}</th>
              <th scope="col">Target</th>
              <th scope="col">Achieved</th>
              <th scope="col">{card.left ? "Pace" : "Result"}</th>
              {!!card.left && <th scope="col">Needed a day</th>}
            </tr>
          </thead>
          <tbody className="divide-y">
            {card.lines.map((l) => (
              <tr key={l.label} className="tabular-nums [&>td]:px-3 [&>td]:py-2 [&>th]:px-3 [&>th]:py-2">
                <th scope="row" className="text-left font-medium whitespace-nowrap">
                  {l.label}
                </th>
                {card.current && <td>{amount(l, l.today)}</td>}
                <td className="font-semibold">{amount(l, l.done)}</td>
                <td>{l.target === undefined ? "–" : amount(l, l.target)}</td>
                <td className="w-[30%]">
                  <TargetBar line={l} card={card} />
                </td>
                <td>
                  <Pace line={l} card={card} />
                </td>
                {!!card.left && <td>{l.perDay === undefined ? "–" : l.perDay ? amount(l, l.perDay) : "Reached"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </Pane>
      <ReportTable title="Sales by market bucket" name={`scorecard-${card.month}`} rowData={card.buckets} columnDefs={cols} totalRow={total} hideSearch />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The list of reports, each with its main figure and its own totals
// ---------------------------------------------------------------------------
type ReportId = "daily" | "category" | "products" | "mis" | "doctor" | "therapist" | "noshow" | "rooms" | "packages" | "zone" | "scorecard"
interface Report {
  label: string
  icon: LucideIcon
  tone: Tone
  /** The figure under its name in the list. */
  headline: (d: Data) => string
  kpis: (d: Data) => Kpi[]
}

const averageOf = (rows: { bookedHours: number; availableHours: number }[]) => ratio(sum(rows, (r) => r.bookedHours), sum(rows, (r) => r.availableHours))
const roomAverage = (d: Data) => ratio(sum(d.rooms, (r) => r.utilisation), d.rooms.length)

const REPORTS: Record<ReportId, Report> = {
  daily: {
    label: "Day-wise billing",
    icon: Receipt,
    tone: "blue",
    headline: (d) => `${formatINRCompact(d.money.total)} collected`,
    kpis: ({ money, daily }) => {
      const best = top(daily, (x) => x.total)
      return [
        { label: "Collected", value: formatINRCompact(money.total), icon: IndianRupee, tone: "emerald" },
        { label: "UPI", value: formatINRCompact(money.upi), extra: formatPercent(ratio(money.upi, money.total)), icon: Smartphone, tone: "blue" },
        { label: "Card", value: formatINRCompact(money.card), extra: formatPercent(ratio(money.card, money.total)), icon: CreditCard, tone: "teal" },
        { label: "Cash", value: formatINRCompact(money.cash), extra: formatPercent(ratio(money.cash, money.total)), icon: Banknote, tone: "sky" },
        { label: "Pending", value: formatINRCompact(money.pending), icon: Hourglass, tone: "amber" },
        { label: "Best day", value: formatINRCompact(best?.total ?? 0), extra: best?.total ? formatDateShort(best.date) : undefined, icon: TrendingUp, tone: "violet" },
      ]
    },
  },
  category: {
    label: "Category-wise",
    icon: ChartPie,
    tone: "violet",
    headline: (d) => (d.categories[0] ? `${d.categories[0].name} ${formatPercent(d.categories[0].share)}` : "No sales"),
    kpis: ({ categories, buckets }) => [
      { label: "Gross sales", value: formatINRCompact(sum(categories, (c) => c.sales)), icon: IndianRupee, tone: "emerald" },
      { label: "Items sold", value: formatNumber(sum(categories, (c) => c.qty)), icon: Boxes, tone: "sky" },
      { label: "Top category", value: categories[0]?.name ?? "–", extra: categories[0] && formatPercent(categories[0].share), icon: ChartPie, tone: "violet" },
      { label: "Top market bucket", value: buckets[0].sales ? buckets[0].name : "–", extra: buckets[0].sales ? formatPercent(buckets[0].share) : undefined, icon: Layers, tone: "blue" },
    ],
  },
  products: {
    label: "Product sales",
    icon: Boxes,
    tone: "teal",
    headline: (d) => `${formatINRCompact(sum(d.products, (p) => p.revenue))} sold`,
    kpis: ({ products }) => {
      const best = productTotals(products)
      return [
        { label: "Product sales", value: formatINRCompact(sum(products, (p) => p.revenue)), icon: IndianRupee, tone: "emerald" },
        { label: "Units sold", value: formatNumber(sum(products, (p) => p.units)), icon: Boxes, tone: "teal" },
        { label: "GST", value: formatINRCompact(sum(products, (p) => p.gstAmount)), icon: BadgePercent, tone: "amber" },
        { label: "Products sold", value: best.length, icon: Layers, tone: "sky" },
        { label: "Best seller", value: best[0]?.product ?? "–", icon: TrendingUp, tone: "violet" },
      ]
    },
  },
  mis: {
    label: "MIS report",
    icon: ChartColumn,
    tone: "sky",
    headline: (d) => `${formatNumber(d.visits.total)} appointments`,
    kpis: ({ visits, bills, money }) => [
      { label: "Revenue", value: formatINRCompact(money.total), icon: IndianRupee, tone: "emerald" },
      { label: "Appointments", value: formatNumber(visits.total), icon: CalendarDays, tone: "blue" },
      { label: "Completed", value: formatNumber(visits.completed), extra: formatPercent(ratio(visits.completed, visits.total)), icon: CalendarCheck, tone: "teal" },
      { label: "Bills", value: formatNumber(bills), icon: Receipt, tone: "sky" },
      { label: "Average bill", value: formatINRCompact(Math.round(ratio(money.total, bills))), icon: TrendingUp, tone: "violet" },
    ],
  },
  doctor: {
    label: "Doctors",
    icon: Stethoscope,
    tone: "emerald",
    headline: (d) => `${formatPercent(averageOf(d.doctors))} of hours booked`,
    kpis: ({ doctors }) => {
      const sales = sum(doctors, (x) => x.totalRevenue)
      const visits = sum(doctors, (x) => x.visits)
      return [
        { label: "Doctors' sales", value: formatINRCompact(sales), icon: IndianRupee, tone: "emerald" },
        { label: "Utilisation", value: formatPercent(averageOf(doctors)), icon: Activity, tone: "sky" },
        { label: "Billed visits", value: formatNumber(visits), icon: Receipt, tone: "blue" },
        { label: "Average / visit", value: formatINRCompact(Math.round(ratio(sales, visits))), icon: TrendingUp, tone: "violet" },
        { label: "Highest sales", value: doctors[0]?.doctor ?? "–", extra: doctors[0] && formatINRCompact(doctors[0].totalRevenue), icon: UserCheck, tone: "teal" },
      ]
    },
  },
  therapist: {
    label: "Therapists",
    icon: Users,
    tone: "sky",
    headline: (d) => `${formatPercent(averageOf(d.therapists))} of hours booked`,
    kpis: ({ therapists }) => [
      { label: "Utilisation", value: formatPercent(averageOf(therapists)), icon: Activity, tone: "sky" },
      { label: "Available", value: `${formatNumber(oneDecimal(sum(therapists, (t) => t.availableHours)))} hrs`, icon: Clock, tone: "blue" },
      { label: "Booked", value: `${formatNumber(oneDecimal(sum(therapists, (t) => t.bookedHours)))} hrs`, icon: CalendarDays, tone: "teal" },
      { label: "Worked", value: `${formatNumber(oneDecimal(sum(therapists, (t) => t.workedHours)))} hrs`, icon: UserCheck, tone: "emerald" },
      { label: "Sessions", value: formatNumber(sum(therapists, (t) => t.sessions)), icon: CalendarCheck, tone: "violet" },
      { label: "Therapists", value: therapists.length, icon: Users, tone: "amber" },
    ],
  },
  noshow: {
    label: "No-show rate",
    icon: UserX,
    tone: "rose",
    headline: (d) => `${formatPercent(d.visits.rate, 1)} missed`,
    kpis: ({ visits, missedByDay }) => {
      const worst = top(missedByDay, (x) => x.rate)
      return [
        { label: "No-show rate", value: formatPercent(visits.rate, 1), icon: BadgePercent, tone: "rose" },
        { label: "No-shows", value: formatNumber(visits.noShow), icon: UserX, tone: "amber" },
        { label: "Cancelled", value: formatNumber(visits.cancelled), extra: formatPercent(ratio(visits.cancelled, visits.total), 1), icon: CalendarX2, tone: "violet" },
        { label: "Appointments", value: formatNumber(visits.total), icon: CalendarDays, tone: "blue" },
        { label: "Highest on", value: worst?.rate ? worst.day : "–", extra: worst?.rate ? formatPercent(worst.rate, 1) : undefined, icon: TrendingUp, tone: "sky" },
      ]
    },
  },
  rooms: {
    label: "Room utilisation",
    icon: DoorOpen,
    tone: "amber",
    headline: (d) => `${formatPercent(roomAverage(d))} of hours booked`,
    kpis: (d) => {
      const best = top(d.rooms, (r) => r.utilisation)
      return [
        { label: "Average utilisation", value: formatPercent(roomAverage(d)), icon: Activity, tone: "sky" },
        { label: "Bookings", value: formatNumber(sum(d.rooms, (r) => r.bookings)), icon: CalendarCheck, tone: "blue" },
        { label: "Hours booked", value: formatNumber(oneDecimal(sum(d.rooms, (r) => r.hours))), icon: Clock, tone: "teal" },
        { label: "Under maintenance", value: d.rooms.filter((r) => r.status === "Maintenance").length, extra: `of ${d.rooms.length} rooms, now`, icon: Wrench, tone: "amber" },
        { label: "Busiest room", value: best?.room ?? "–", extra: best && formatPercent(best.utilisation), icon: DoorOpen, tone: "violet" },
      ]
    },
  },
  packages: {
    label: "Package balance",
    icon: Package,
    tone: "violet",
    headline: (d) => `${formatINRCompact(sum(d.packages, (p) => p.value))} unused`,
    kpis: (d) => {
      const t = packageTotals(d.packages)
      return [
        { label: "Packages", value: formatNumber(t.packages), icon: Package, tone: "violet" },
        { label: "Sessions sold", value: formatNumber(t.sold), icon: Boxes, tone: "blue" },
        { label: "Sessions used", value: formatNumber(t.used), extra: formatPercent(ratio(t.used, t.sold)), icon: CalendarCheck, tone: "teal" },
        { label: "Balance", value: formatNumber(t.balance), icon: Hourglass, tone: "amber" },
        { label: "Unused value", value: formatINRCompact(t.value), icon: IndianRupee, tone: "emerald" },
      ]
    },
  },
  zone: {
    label: "Zone dashboard",
    icon: MapIcon,
    tone: "blue",
    headline: ({ zones }) => {
      const groups = zones.filter((z) => z.branches !== undefined).length
      const own = zones.length - groups
      return `${groups} ${groups === 1 ? "zone" : "zones"}, ${own} ${own === 1 ? "branch" : "branches"}`
    },
    kpis: ({ whole, zones }) => {
      const kpi = (label: string, line: TargetLine, icon: LucideIcon, tone: Tone): Kpi => ({ label, value: amount(line, line.done), extra: line.pct === undefined ? undefined : `${formatPercent(line.pct)} of target`, icon, tone })
      const best = top(
        zones.filter((z) => z.branches !== undefined && z.card.lines[0].pct !== undefined),
        (z) => z.card.lines[0].pct ?? 0
      )
      return [
        kpi("Collection", whole.lines[0], IndianRupee, "emerald"),
        kpi("Treatments", whole.treatments, Stethoscope, "blue"),
        kpi("Products", whole.lines[2], Boxes, "teal"),
        kpi("Sessions", whole.lines[1], CalendarCheck, "violet"),
        { label: "Leading zone", value: best?.zone ?? "–", icon: TrendingUp, tone: "amber" },
      ]
    },
  },
  scorecard: {
    label: "Clinic scorecard",
    icon: Target,
    tone: "rose",
    headline: ({ card }) => (card.lines[0].pct === undefined ? "No target set" : `${formatPercent(card.lines[0].pct)} of collection target`),
    kpis: ({ card }) => {
      const [collection, sessions] = card.lines
      return [
        card.current
          ? { label: "Collected today", value: formatINRCompact(collection.today), icon: IndianRupee, tone: "emerald" }
          : { label: "Collected", value: formatINRCompact(collection.done), icon: IndianRupee, tone: "emerald" },
        card.current ? { label: "Sessions today", value: formatNumber(sessions.today), icon: CalendarCheck, tone: "violet" } : { label: "Sessions", value: formatNumber(sessions.done), icon: CalendarCheck, tone: "violet" },
        { label: "Net revenue, no GST", value: formatINRCompact(card.netRevenue), icon: Receipt, tone: "blue" },
        { label: "Hours of service", value: formatNumber(oneDecimal(card.hours)), icon: Clock, tone: "teal" },
        { label: "Doctors, therapists", value: card.team, icon: Users, tone: "sky" },
        { label: "Days left", value: card.left, extra: `of ${card.days}`, icon: Hourglass, tone: "amber" },
      ]
    },
  },
}

const GROUPS: { label: string; reports: ReportId[] }[] = [
  { label: "Billing and sales", reports: ["daily", "category", "products", "mis"] },
  { label: "Team", reports: ["doctor", "therapist", "noshow"] },
  { label: "Clinic", reports: ["rooms", "packages"] },
  { label: "Targets", reports: ["zone", "scorecard"] },
]

function ReportList({ d, value, onChange }: { d: Data; value: ReportId; onChange: (id: ReportId) => void }) {
  return (
    <nav aria-label="Reports" className="flex min-h-0 min-w-0 rounded-2xl border bg-card p-1.5 shadow-xs max-lg:gap-1 max-lg:overflow-x-auto lg:flex-col lg:gap-2 lg:overflow-y-auto">
      {GROUPS.map((g) => (
        <div key={g.label} className="max-lg:contents">
          <h2 className="px-2 pt-1 pb-0.5 text-[11px] font-semibold text-muted-foreground max-lg:sr-only">{g.label}</h2>
          <ul className="max-lg:flex max-lg:gap-1">
            {g.reports.map((id) => {
              const { label, icon: Icon, tone, headline } = REPORTS[id]
              const on = id === value
              return (
                <li key={id}>
                  <button type="button" aria-current={on || undefined} onClick={() => onChange(id)} className={cn("flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", on && "bg-primary/10 ring-1 ring-primary/40 ring-inset hover:bg-primary/10")}>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 leading-tight whitespace-nowrap">
                      <span className="block truncate text-[13px] font-medium">{label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{headline(d)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function ReportsModule() {
  const { branch, setBranch } = useBranch()
  const [report, setReport] = useState<ReportId>("daily")
  const [dates, setDates] = useState<DateRangeValue>({ from: addDays(TODAY, -29), to: TODAY })
  const [misLevel, setMisLevel] = useState<MisLevel>("daily")
  const [pick, setPick] = useState<string | null>(null)
  const [month, setMonth] = useState(TODAY.slice(0, 7))
  const [editing, setEditing] = useState(false)
  const { branchList } = useBranch()
  const { targets } = useClinicSettings()
  // A choice made in the scorecard counts while it is part of what the header shows.
  const inHeader = (filter: string) => branch === "all" || filter === branch || (isSeveral(branch) && inFilter(filter, branch))
  const clinic = pick && inHeader(pick) ? pick : branch
  const reports = useReports(branch, dates.from, dates.to, rangeDays(dates))
  const card = useMemo(() => clinicScorecard(clinic, month, targets), [clinic, month, targets])
  const zones = useMemo(() => zoneRows(branchList, branch, month, targets), [branchList, branch, month, targets])
  const whole = useMemo(() => {
    const ids = zones.filter((z) => z.branches !== undefined)
    return ids.length === 1 ? ids[0].card : clinicScorecard("all", month, targets)
  }, [zones, month, targets])
  const d = { ...reports, card, zones, whole }

  return (
    <OneScreen title="Reports">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <KpiStrip items={REPORTS[report].kpis(d)} />
        <div className="flex min-h-13 items-center rounded-2xl border bg-card px-2.5 shadow-xs max-sm:w-full max-sm:py-2 sm:shrink-0">
          {report === "scorecard" || report === "zone" ? (
            <div className="flex flex-wrap items-center gap-2">
              {report === "scorecard" && isSeveral(branch) && <BranchScopeSelect className="w-52 text-[13px]!" value={clinic} onChange={setPick} branches={branchList} within={branch} />}
              <Picker label="Month" className="w-32" value={month} onChange={setMonth} options={targetMonths().map((m) => ({ value: m, label: formatMonth(m) }))} />
            </div>
          ) : report === "packages" ? <p className="px-1 text-[13px] text-muted-foreground">Balance as of today, for packages of any date</p> : <DateRangeFilter value={dates} onChange={setDates} />}
        </div>
      </div>
      <div className="grid min-h-0 min-w-0 flex-1 gap-3 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-[14.5rem_minmax(0,1fr)]">
        <ReportList d={d} value={report} onChange={setReport} />
        <div className="flex min-h-0 min-w-0 flex-col lg:max-xl:overflow-y-auto">
          {report === "daily" && <DailyView d={d} />}
          {report === "category" && <CategoryView d={d} />}
          {report === "products" && <ProductsView d={d} />}
          {report === "mis" && <MisView d={d} level={misLevel} onLevel={setMisLevel} />}
          {report === "doctor" && <DoctorsView d={d} />}
          {report === "therapist" && <TherapistsView d={d} />}
          {report === "noshow" && <NoShowView d={d} />}
          {report === "rooms" && <RoomsView d={d} />}
          {report === "packages" && <PackagesView d={d} />}
          {report === "zone" && <ZonesView
              d={d}
              onOpen={(filter) => {
                setPick(filter)
                if (!inHeader(filter)) setBranch(filter)
                setReport("scorecard")
              }}
            />}
          {report === "scorecard" && <ScorecardView card={card} onTargets={() => setEditing(true)} />}
        </div>
      </div>
      {editing && <TargetsDialog branchId={clinic} month={month} onClose={() => setEditing(false)} />}
    </OneScreen>
  )
}
