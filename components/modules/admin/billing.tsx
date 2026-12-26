"use client"

import { useDeferredValue, useMemo, useState } from "react"
import Link from "next/link"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { CalendarRange, CircleCheck, CircleDashed, Clock, Hourglass, IndianRupee, Mail, MessageCircle, Phone, Plus, Printer, Receipt, ReceiptText, Search, TrendingUp, UserRound, Users, Wallet, X } from "lucide-react"
import { Cell, Pie, PieChart } from "recharts"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { DateRangeFilter, rangeDays, type DateRangeValue } from "@/components/date-range-filter"
import { dateFormatter, inrFormatter, PATIENT_ID_COLUMN, StatusCell } from "@/components/grid-cells"
import { InvoicePreview } from "@/components/invoice-preview"
import { BillDialog, CollectDialog } from "@/components/modules/shared/bill-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { PrintBill } from "@/components/print-bill"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { usePatients } from "@/components/use-patients"
import { BigButton, OneScreen, Pane, type Stat, StatStrip } from "@/components/workbench"
import { addDays, branchName, getPatient, inBranch, isSeveral, oneBranchOf, patientPackages, procedureName, staffName, sumInvoices, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { formatDate, formatDateShort, formatINR, formatINRCompact, formatPercent } from "@/lib/format"
import { billLinks } from "@/lib/send-bill"
import type { Appointment, Invoice, Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

type Status = "all" | Invoice["status"]
const dueOf = (i: Invoice) => i.total - i.paid
const count = (n: number, one: string) => `${n.toLocaleString("en-IN")} ${one}${n === 1 ? "" : "s"}`

// ---------------------------------------------------------------------------
// Search: name, UHID, phone or email of the patient, or a bill number
// ---------------------------------------------------------------------------
const digits = (s: string) => s.replace(/\D/g, "")
function patientMatches(p: Patient, q: string) {
  const text = `${p.name} ${p.uhid} ${p.email}`.toLowerCase()
  if (q.split(/\s+/).every((word) => text.includes(word))) return true
  // A phone number may be typed with or without spaces and country code.
  return /^[\d\s+-]+$/.test(q) && digits(q).length >= 3 && digits(p.phone).includes(digits(q))
}

// ---------------------------------------------------------------------------
// Charts for the chosen branch and dates
// ---------------------------------------------------------------------------
const MODES = [
  { key: "upi", label: "UPI", color: "var(--chart-1)" },
  { key: "card", label: "Card", color: "var(--chart-2)" },
  { key: "cash", label: "Cash", color: "var(--chart-3)" },
] as const
const AGES = [
  { label: "Last 7 days", from: 0, to: 6 },
  { label: "8 to 30 days old", from: 7, to: 29 },
  { label: "Over 30 days old", from: 30, to: Infinity },
]
const BAND = "h-56 lg:h-52"

function Overview({ bills, dates }: { bills: Invoice[]; dates: DateRangeValue }) {
  const days = useMemo(() => {
    const rows = Array.from({ length: rangeDays(dates) }, (_, n) => ({ date: addDays(dates.from, n), upi: 0, card: 0, cash: 0 }))
    for (const i of bills) {
      const row = rows[dayDiff(i.date, dates.from)]
      const mode = MODES.find((m) => m.label === i.mode)
      if (row && mode) row[mode.key] += i.paid
    }
    return rows.map((d) => ({ ...d, day: formatDateShort(d.date) }))
  }, [bills, dates])
  const { collected, pending } = sumInvoices(bills)
  const gst = bills.reduce((s, i) => s + i.gstAmount, 0)
  const modes = MODES.map((m) => ({ ...m, value: days.reduce((s, d) => s + d[m.key], 0) }))
  const ages = AGES.map((a) => {
    const own = bills.filter((i) => dueOf(i) > 0 && dayDiff(TODAY, i.date) >= a.from && dayDiff(TODAY, i.date) <= a.to)
    return { ...a, bills: own.length, due: own.reduce((s, i) => s + dueOf(i), 0) }
  })
  const most = Math.max(1, ...ages.map((a) => a.due))
  return (
    <div className="grid shrink-0 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <Pane icon={TrendingUp} tone="emerald" title={`${formatINR(collected)} received`} note={`By bill date · GST in these bills ${formatINR(gst)}`} className={cn(BAND, "md:max-xl:col-span-2")} bodyClassName="px-2 pt-1 pb-2">
        <SimpleBarChart data={days} xKey="day" stacked bars={MODES.map((m) => ({ ...m }))} className="h-full w-full" />
      </Pane>
      <Pane icon={Wallet} title="How patients paid" note="Share of the money received" className={BAND} bodyClassName="flex items-center gap-4">
        {collected > 0 ? (
          <>
            <ChartContainer config={Object.fromEntries(modes.map((m) => [m.label, { label: m.label, color: m.color }]))} className="aspect-square h-full max-h-32 shrink-0">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel formatter={(v, name) => <span>{`${name}: ${formatINR(Number(v))}`}</span>} />} />
                <Pie data={modes} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="98%" paddingAngle={2} strokeWidth={0} isAnimationActive={false}>
                  {modes.map((m) => (
                    <Cell key={m.key} fill={m.color} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <ul className="min-w-0 flex-1 space-y-2.5 text-[13px]">
              {modes.map((m) => (
                <li key={m.key} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: m.color }} aria-hidden />
                  {m.label}
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">{formatPercent(m.value / collected)}</span>
                  <b className="w-16 text-right font-semibold tabular-nums">{formatINRCompact(m.value)}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="w-full text-center text-[13px] text-muted-foreground">No money received in these dates.</p>
        )}
      </Pane>
      <Pane icon={Hourglass} tone="rose" title={`${formatINR(pending)} still to collect`} note="By how old the bill is" className={BAND}>
        <ul className="flex min-h-full flex-col justify-around gap-2">
          {ages.map((a) => (
            <li key={a.label} className="text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{a.label}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="mr-2 text-xs text-muted-foreground">{count(a.bills, "bill")}</span>
                  <b className="font-semibold">{formatINR(a.due)}</b>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rose-500/15" aria-hidden>
                <div className="h-full rounded-full bg-rose-500" style={{ width: `${(a.due / most) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Pane>
    </div>
  )
}

// ---------------------------------------------------------------------------
// What a search shows in place of the charts
// ---------------------------------------------------------------------------
function PatientPanel({ patient, bills, onBill, onCollect }: { patient: Patient; bills: Invoice[]; onBill: () => void; onCollect: (i: Invoice) => void }) {
  const { billed, collected, pending } = sumInvoices(bills)
  const unpaid = bills.filter((i) => dueOf(i) > 0)
  const last = bills.reduce((d, i) => (i.date > d ? i.date : d), "")
  const chart = [...bills].sort((a, b) => a.date.localeCompare(b.date)).slice(-10).map((i) => ({ day: formatDateShort(i.date), paid: i.paid, due: dueOf(i) }))
  return (
    <div className="grid shrink-0 gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section aria-label={`Summary of ${patient.name}`} className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-3 shadow-xs lg:h-52">
        <div className="flex flex-wrap items-center gap-3">
          <PatientAvatar patient={patient} className="size-12" />
          <div className="min-w-0 flex-1 basis-44">
            <h2 className="truncate font-semibold">{patient.name}</h2>
            <p className="font-mono text-xs text-muted-foreground">{patient.uhid}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="text-[13px]!" asChild>
              <Link href={`/super-admin/patients/${patient.id}`}>
                <UserRound /> Open chart
              </Link>
            </Button>
            <Button size="sm" variant={unpaid.length ? "outline" : "default"} className="text-[13px]!" onClick={onBill}>
              <Plus /> New bill
            </Button>
            {unpaid.length === 1 && (
              <Button size="sm" className="text-[13px]!" onClick={() => onCollect(unpaid[0])}>
                <IndianRupee /> Collect {formatINR(pending)}
              </Button>
            )}
          </div>
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Phone className="size-3.5" aria-hidden /> {patient.phone || "No phone number"}
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <Mail className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{patient.email || "No email"}</span>
          </span>
        </p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Billed", value: formatINR(billed) },
            { label: "Paid", value: formatINR(collected) },
            { label: "Still due", value: formatINR(pending), alert: pending > 0 },
            { label: "Last bill", value: last ? formatDate(last) : "None" },
          ].map((f) => (
            <div key={f.label} className={cn("rounded-xl bg-muted/60 px-3 py-2", f.alert && "bg-rose-500/10")}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className={cn("text-base leading-tight font-semibold tabular-nums", f.alert && "text-rose-700 dark:text-rose-300")}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Pane icon={ReceiptText} title="Bill by bill" note={bills.length > 10 ? "The 10 latest" : "Paid and still due on each"} className={BAND} bodyClassName="px-2 pt-1 pb-2">
        {chart.length ? (
          <SimpleBarChart
            data={chart}
            xKey="day"
            stacked
            bars={[
              { key: "paid", label: "Paid", color: "var(--chart-1)" },
              { key: "due", label: "Still due", color: "var(--chart-4)" },
            ]}
            className="h-full w-full"
          />
        ) : (
          <p className="grid h-full place-items-center text-[13px] text-muted-foreground">No bills yet.</p>
        )}
      </Pane>
    </div>
  )
}

const MANY = 40
function PatientRow({ patient, note, extra, onPick }: { patient: Patient; note: string; extra?: React.ReactNode; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="flex w-full min-w-0 items-center gap-2.5 rounded-xl border bg-card px-2.5 py-2 text-left outline-none hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring">
      <PatientAvatar patient={patient} className="size-9" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13px] font-medium">{patient.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{note}</span>
      </span>
      {extra}
    </button>
  )
}

function MatchPanel({ patients, bills, onPick }: { patients: Patient[]; bills: Invoice[]; onPick: (id: string) => void }) {
  return (
    <Pane icon={Users} title={patients.length ? `${count(patients.length, "patient")} found` : "No patient found"} note={patients.length ? "Choose one to see only their bills" : bills.length ? "Showing bills with this number" : "Check the spelling, or try the phone number or UHID"} className={cn(BAND, "shrink-0")}>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {patients.slice(0, MANY).map((p) => {
          const own = bills.filter((i) => i.patientId === p.id)
          const { pending } = sumInvoices(own)
          return <PatientRow key={p.id} patient={p} note={`${p.phone} · ${count(own.length, "bill")}`} extra={pending > 0 && <span className="shrink-0 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-300">{formatINR(pending)} due</span>} onPick={() => onPick(p.id)} />
        })}
      </div>
      {patients.length > MANY && <p className="pt-2 text-center text-xs text-muted-foreground">Type more of the name to see the rest.</p>}
    </Pane>
  )
}

/** Who the new bill is for. Visits seen today without a bill come first. */
function PickPatient({ patients, visits, onPick, onClose }: { patients: Patient[]; visits: Appointment[]; onPick: (p: Patient, visit?: Appointment) => void; onClose: () => void }) {
  const [text, setText] = useState("")
  const q = text.trim().toLowerCase()
  const found = q ? patients.filter((p) => patientMatches(p, q)).slice(0, MANY) : []
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[min(34rem,calc(100dvh-2rem))] flex-col gap-3 sm:max-w-lg">
        <DialogTitle className="font-semibold">Who is the bill for?</DialogTitle>
        <DialogDescription className="sr-only">Search for a patient, or choose a visit from today that has no bill.</DialogDescription>
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Patient name, phone or UHID" aria-label="Search patients" className="pl-8 text-[13px]!" />
        </div>
        <div className="-mx-1 min-h-0 flex-1 space-y-1.5 overflow-y-auto px-1 pb-1">
          {!q && <p className="text-xs font-medium text-muted-foreground">{visits.length ? "Here today, not billed yet" : "Everyone seen today has a bill. Search for a patient above."}</p>}
          {!q &&
            visits.map((v) => {
              const p = getPatient(v.patientId)
              return p && <PatientRow key={v.id} patient={p} note={`${procedureName(v.procedureId)} · ${staffName(v.doctorId)}`} onPick={() => onPick(p, v)} />
            })}
          {found.map((p) => (
            <PatientRow key={p.id} patient={p} note={`${p.uhid} · ${p.phone}`} onPick={() => onPick(p, visits.find((v) => v.patientId === p.id))} />
          ))}
          {q && !found.length && <p className="py-8 text-center text-[13px] text-muted-foreground">No patient found.</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------
const GRID: GridOptions = {
  rowHeight: 46,
  headerHeight: 34,
  pagination: false,
  tooltipShowDelay: 300,
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "44px" } },
}
const ICON = "bg-muted"

type Open = { kind: "preview" | "collect"; id: string } | { kind: "pick" } | { kind: "bill"; patient: Patient; visit?: Appointment }

export function BillingModule() {
  const { branch } = useBranch()
  const { invoices, sessionsUsed, records } = useClinicRecords()
  const { appointments } = useAppointments()
  const { bill: template } = useClinicSettings()
  const patients = usePatients()
  const [status, setStatus] = useState<Status>("all")
  const [dates, setDates] = useState<DateRangeValue>({ from: addDays(TODAY, -44), to: TODAY })
  const [text, setText] = useState("")
  const [chosenId, setChosenId] = useState<string>()
  const [open, setOpen] = useState<Open | null>(null)
  const [printing, setPrinting] = useState<Invoice | null>(null)
  const q = useDeferredValue(text.trim().toLowerCase())
  const close = () => setOpen(null)

  const found = useMemo(() => (q ? patients.filter((p) => patientMatches(p, q)) : []), [patients, q])
  // One match needs no choosing.
  const patient = chosenId ? patients.find((p) => p.id === chosenId) : found.length === 1 ? found[0] : undefined
  const searching = !!patient || !!q

  /** A search looks through every bill; otherwise the branch and dates decide. */
  const scope = useMemo(() => {
    const newest = (list: Invoice[]) => [...list].reverse().sort((a, b) => b.date.localeCompare(a.date))
    if (patient) return newest(invoices.filter((i) => i.patientId === patient.id))
    if (q) {
      const ids = new Set(found.map((p) => p.id))
      return newest(invoices.filter((i) => ids.has(i.patientId) || i.number.toLowerCase().includes(q)))
    }
    return newest(inBranch(invoices, branch).filter((i) => i.date >= dates.from && i.date <= dates.to))
  }, [invoices, branch, dates, patient, q, found])
  const rows = useMemo(() => (status === "all" ? scope : scope.filter((i) => i.status === status)), [scope, status])

  const stats: Stat<Status>[] = (
    [
      { id: "all", label: "All bills", hint: "Everything billed, GST included", icon: Receipt, tone: "blue", sum: (l) => sumInvoices(l).billed },
      { id: "Paid", label: "Paid", hint: "Nothing left to collect", icon: CircleCheck, tone: "emerald", sum: (l) => sumInvoices(l).billed },
      { id: "Partial", label: "Part paid, due", hint: "Some money received; the amount is what is still due", icon: CircleDashed, tone: "amber", sum: (l) => sumInvoices(l).pending },
      { id: "Pending", label: "Not paid, due", hint: "No money received yet", icon: Clock, tone: "rose", sum: (l) => sumInvoices(l).pending },
    ] as (Omit<Stat<Status>, "value"> & { sum: (list: Invoice[]) => number })[]
  ).map(({ sum, ...s }) => {
    const own = s.id === "all" ? scope : scope.filter((i) => i.status === s.id)
    return {
      ...s,
      value: (
        <span className="whitespace-nowrap">
          {formatINRCompact(sum(own))}
          <span className="ml-1.5 text-xs font-medium text-muted-foreground max-sm:hidden">{count(own.length, "bill")}</span>
        </span>
      ),
    }
  })

  const unbilled = useMemo(() => {
    const done = new Set(invoices.map((i) => i.appointmentId))
    return appointments.filter((a) => a.date === TODAY && ["Arrived", "Waiting", "In Session", "Completed"].includes(a.status) && !done.has(a.id)).sort((a, b) => a.start.localeCompare(b.start))
  }, [appointments, invoices])

  const search = (value: string) => {
    setText(value)
    setChosenId(undefined)
  }
  const startBill = (p: Patient) => setOpen({ kind: "bill", patient: p, visit: unbilled.find((v) => v.patientId === p.id) })

  const onePatient = !!patient
  const several = searching || isSeveral(branch)
  const columnDefs = useMemo<ColDef<Invoice>[]>(
    () => [
      { ...(PATIENT_ID_COLUMN as ColDef<Invoice>), minWidth: 180, flex: 1.5, pinned: "left", hide: onePatient },
      { field: "number", headerName: "Bill no.", minWidth: 172, flex: 1.2 },
      { field: "date", valueFormatter: dateFormatter, minWidth: 105 },
      { headerName: "For", valueGetter: (p) => p.data?.items.map((i) => i.description).join(", "), tooltipValueGetter: (p) => p.value, minWidth: 130, flex: 1.6 },
      { field: "total", valueFormatter: inrFormatter, cellClass: "font-semibold tabular-nums", minWidth: 85 },
      { field: "paid", valueFormatter: inrFormatter, cellClass: "tabular-nums", minWidth: 85 },
      { headerName: "Due", valueGetter: (p) => p.data && dueOf(p.data), valueFormatter: (p) => (p.value ? formatINR(p.value) : "–"), cellClass: (p) => (p.value ? "font-semibold tabular-nums text-rose-700 dark:text-rose-300" : "text-muted-foreground"), minWidth: 80 },
      { field: "mode", headerName: "Paid by", valueFormatter: (p) => (p.data?.paid || p.value === "Package" ? p.value : "–"), minWidth: 80 },
      { field: "status", cellRenderer: StatusCell, minWidth: 92 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: !several, minWidth: 110 },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value), hide: several, context: { exportHidden: true }, minWidth: 140 },
      { field: "category", hide: true, context: { exportHidden: true } },
      { field: "subtotal", hide: true, context: { exportHidden: true } },
      { field: "discount", hide: true, context: { exportHidden: true } },
      { field: "gstAmount", headerName: "GST", hide: true, context: { exportHidden: true } },
      { field: "loyaltyRedeemed", headerName: "Points used", hide: true, context: { exportHidden: true } },
      {
        colId: "view",
        headerName: "Send, print, collect",
        pinned: "right",
        width: 156,
        minWidth: 156,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Invoice>) => {
          if (!data) return null
          const links = billLinks(data, template)
          const name = getPatient(data.patientId)?.name
          return (
            <div className="flex h-full items-center gap-1.5">
              {links.whatsapp ? (
                <Button variant="ghost" size="icon-sm" className="bg-emerald-500/10 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-300" asChild>
                  <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" title={`WhatsApp this bill to ${name}`} aria-label={`WhatsApp bill ${data.number} to ${name}`}>
                    <MessageCircle />
                  </a>
                </Button>
              ) : (
                <Button variant="ghost" size="icon-sm" className={cn(ICON, "cursor-not-allowed opacity-50")} title="No phone number on file" aria-label="No phone number on file" aria-disabled>
                  <MessageCircle />
                </Button>
              )}
              {links.email ? (
                <Button variant="ghost" size="icon-sm" className="bg-sky-500/10 text-sky-700 hover:bg-sky-600 hover:text-white dark:text-sky-300" asChild>
                  <a href={links.email} title={`Email this bill to ${name}`} aria-label={`Email bill ${data.number} to ${name}`}>
                    <Mail />
                  </a>
                </Button>
              ) : (
                <Button variant="ghost" size="icon-sm" className={cn(ICON, "cursor-not-allowed opacity-50")} title="No email on file" aria-label="No email on file" aria-disabled>
                  <Mail />
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" className={ICON} title="Print" aria-label={`Print bill ${data.number}`} onClick={() => setPrinting({ ...data })}>
                <Printer />
              </Button>
              {dueOf(data) > 0 && (
                <Button variant="ghost" size="icon-sm" className="bg-rose-500/10 text-rose-700 hover:bg-rose-600 hover:text-white dark:text-rose-300" title={`Collect ${formatINR(dueOf(data))}`} aria-label={`Collect ${formatINR(dueOf(data))} on bill ${data.number}`} onClick={() => setOpen({ kind: "collect", id: data.id })}>
                  <IndianRupee />
                </Button>
              )}
            </div>
          )
        },
      },
    ],
    [several, onePatient, template]
  )

  const openInvoice = open && "id" in open ? invoices.find((i) => i.id === open.id) : undefined
  return (
    <OneScreen title="Billing">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Bill status" stats={stats} value={status} onChange={setStatus} />
        <BigButton main icon={Plus} onClick={() => (patient ? startBill(patient) : setOpen({ kind: "pick" }))}>
          New bill
        </BigButton>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-64 md:max-w-md">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={text} onChange={(e) => search(e.target.value)} onKeyDown={(e) => e.key === "Escape" && search("")} placeholder="Search patient name, phone, UHID or bill no." aria-label="Search bills" className="h-8 bg-card pr-8 pl-8 text-[13px]!" />
          {searching && (
            <Button variant="ghost" size="icon-sm" className="absolute top-0.5 right-0.5 size-7" aria-label="Clear search" onClick={() => search("")}>
              <X />
            </Button>
          )}
        </div>
        <div className="ml-auto">
          {searching ? (
            <p className="flex h-8 items-center gap-1.5 text-[13px] text-muted-foreground">
              <CalendarRange className="size-4" aria-hidden /> All dates, all branches
            </p>
          ) : (
            <DateRangeFilter value={dates} onChange={setDates} />
          )}
        </div>
      </div>

      {patient ? <PatientPanel patient={patient} bills={scope} onBill={() => startBill(patient)} onCollect={(i) => setOpen({ kind: "collect", id: i.id })} /> : q ? <MatchPanel patients={found} bills={scope} onPick={(id) => {
        setChosenId(id)
        setText(getPatient(id)?.name ?? "")
      }} /> : <Overview bills={scope} dates={dates} />}

      <DataGrid<Invoice>
        fill
        hideSearch
        className="gap-2 lg:min-h-52 [&_.ag-cell]:px-2.5! [&_.ag-header-cell]:px-2.5! [&_button]:text-[13px]!"
        gridOptions={GRID as GridOptions<Invoice>}
        rowData={rows}
        columnDefs={columnDefs}
        exportName="bills"
        onRowClicked={(i) => {
          setPrinting(null)
          setOpen({ kind: "preview", id: i.id })
        }}
        title={
          <h2 className="text-sm font-semibold">
            {patient ? `Bills of ${patient.name}` : searching ? "Bills found" : "Bills"} <span className="ml-1 text-xs font-medium text-muted-foreground">{count(rows.length, "bill")} · click one to open it</span>
          </h2>
        }
      />

      {open?.kind === "pick" && <PickPatient patients={patients} visits={unbilled.filter((v) => inBranch([v], branch).length)} onClose={close} onPick={(p, visit) => setOpen({ kind: "bill", patient: p, visit })} />}
      {open?.kind === "bill" && (
        <BillDialog
          patient={open.patient}
          appointment={open.visit}
          extraProcedureIds={records.flatMap((r) => (open.visit && r.appointmentId === open.visit.id && r.kind === "procedures" ? r.procedureIds : []))}
          packages={withSessionsUsed(patientPackages(open.patient.id), sessionsUsed)}
          saleBranchId={isSeveral(branch) ? open.patient.branchId : oneBranchOf(branch)}
          onOpenChange={(o) => !o && close()}
          onCreated={(i) => setOpen({ kind: "preview", id: i.id })}
        />
      )}
      {open?.kind === "collect" && openInvoice && <CollectDialog invoice={openInvoice} onOpenChange={(o) => !o && close()} onCollected={() => setOpen({ kind: "preview", id: openInvoice.id })} />}
      <InvoicePreview invoice={(open?.kind === "preview" && openInvoice) || null} onOpenChange={(o) => !o && close()} onCollect={() => openInvoice && setOpen({ kind: "collect", id: openInvoice.id })} />
      {printing && <PrintBill key={printing.id} invoice={printing} onDone={() => setPrinting(null)} />}
    </OneScreen>
  )
}
