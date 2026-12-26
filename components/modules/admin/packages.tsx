"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { CalendarX2, CircleCheck, Eye, Hourglass, KeyRound, Package, PackageOpen, Sparkles, X } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter } from "@/components/grid-cells"
import { SessionBlocks, SessionDialog } from "@/components/modules/admin/session-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { Button } from "@/components/ui/button"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { OneScreen, Pane, StatStrip, type Stat } from "@/components/workbench"
import { branchName, getPatient, inBranch, isSeveral, packages, patientName, procedureName, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { formatDate, formatINRCompact } from "@/lib/format"
import type { PatientPackage } from "@/lib/types"
import { cn } from "@/lib/utils"

const SOON_DAYS = 30

type State = "Active" | "Completed" | "Expired"
type Row = PatientPackage & { left: number; daysLeft: number; state: State; /** Money taken for sessions not done yet. */ valueLeft: number }

const FILTERS = {
  all: { label: "All packages", hint: "Every package sold", icon: Package, tone: "blue", match: () => true },
  active: { label: "Active", hint: "Sessions left and still valid", icon: PackageOpen, tone: "teal", match: (r) => r.state === "Active" },
  soon: { label: "Ending soon", hint: `Active, but ending within ${SOON_DAYS} days`, icon: Hourglass, tone: "amber", match: (r) => r.state === "Active" && r.daysLeft <= SOON_DAYS },
  completed: { label: "Completed", hint: "All sessions used", icon: CircleCheck, tone: "emerald", match: (r) => r.state === "Completed" },
  expired: { label: "Expired", hint: "Ended with sessions left", icon: CalendarX2, tone: "rose", match: (r) => r.state === "Expired" },
} satisfies Record<string, Omit<Stat<string>, "id" | "value"> & { match: (r: Row) => boolean }>
type Filter = keyof typeof FILTERS

const daysText = (days: number) => (days < 0 ? "Ended" : days === 0 ? "Ends today" : days === 1 ? "1 day left" : days <= 60 ? `${days} days left` : `${Math.round(days / 30)} months left`)

const GRID: GridOptions<Row> = {
  rowHeight: 54,
  headerHeight: 36,
  tooltipShowDelay: 300,
  getRowId: (p) => p.data.id,
  // Headers only sort; the page has its own filters.
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "52px" } },
}

function TwoLines({ top, below, belowClass }: { top: React.ReactNode; below: React.ReactNode; belowClass?: string }) {
  return (
    <div className="flex h-full min-w-0 flex-col justify-center leading-tight">
      <span className="truncate">{top}</span>
      <span className={cn("mt-0.5 truncate text-[11px] text-muted-foreground", belowClass)}>{below}</span>
    </div>
  )
}

function PatientCell({ data }: ICellRendererParams<Row>) {
  const patient = data && getPatient(data.patientId)
  if (!patient) return null
  return (
    <div className="flex h-full items-center gap-2.5">
      <PatientAvatar patient={patient} className="size-9" />
      <TwoLines top={<b className="font-medium">{patient.name}</b>} below={<span className="font-mono">{patient.uhid}</span>} />
    </div>
  )
}

function SessionsCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  return (
    <div className="flex h-full flex-col justify-center gap-1.5 pr-2 leading-tight">
      <SessionBlocks used={data.usedSessions} total={data.totalSessions} />
      <span className="flex justify-between text-[11px] text-muted-foreground">
        <span>
          {data.usedSessions} of {data.totalSessions} used
        </span>
        {data.left > 0 && <b className="font-semibold text-foreground">{data.left} left</b>}
      </span>
    </div>
  )
}

function ValidCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  const soon = FILTERS.soon.match(data)
  return <TwoLines top={formatDate(data.validTill)} below={data.state === "Completed" ? "Completed" : daysText(data.daysLeft)} belowClass={cn(soon && "font-medium text-amber-700 dark:text-amber-300", data.state === "Expired" && "font-medium text-rose-600 dark:text-rose-400")} />
}

export function PackagesModule({ base = "/super-admin" }: { base?: string }) {
  const { branch } = useBranch()
  const records = useClinicRecords()
  const [filter, setFilter] = useState<Filter>("all")
  const [treatment, setTreatment] = useState<string | null>(null)
  const [closingId, setClosingId] = useState<string | null>(null)

  const rows = useMemo<Row[]>(
    () =>
      // `records` also changes when a package is sold.
      withSessionsUsed(inBranch(packages, branch), records.sessionsUsed)
        .map((p) => {
          const left = Math.max(0, p.totalSessions - p.usedSessions)
          const daysLeft = dayDiff(p.validTill, TODAY)
          const state: State = !left ? "Completed" : daysLeft < 0 ? "Expired" : "Active"
          return { ...p, left, daysLeft, state, valueLeft: Math.round((p.amount * left) / p.totalSessions) }
        })
        .sort((a, b) => Number(b.state === "Active") - Number(a.state === "Active") || a.validTill.localeCompare(b.validTill)),
    [branch, records]
  )
  const shown = useMemo(() => rows.filter((r) => FILTERS[filter].match(r) && (!treatment || r.procedureId === treatment)), [rows, filter, treatment])

  const active = rows.filter(FILTERS.active.match)
  const total = (pick: (r: Row) => number, list = active) => list.reduce((s, r) => s + pick(r), 0)
  const sessionsLeft = total((r) => r.left)
  const sessionsSold = total((r) => r.totalSessions)
  const treatments = [...new Set(rows.map((r) => r.procedureId))].map((id) => ({ id, count: rows.filter((r) => r.procedureId === id).length })).sort((a, b) => b.count - a.count).slice(0, 4)
  const closing = rows.find((r) => r.id === closingId)

  const columnDefs = useMemo<ColDef<Row>[]>(
    () => [
      { field: "patientId", headerName: "Patient", cellRenderer: PatientCell, valueFormatter: (p) => patientName(p.value), getQuickFilterText: (p) => `${patientName(p.value)} ${getPatient(p.value)?.uhid} ${getPatient(p.value)?.phone.replace(/\D/g, "")}`, comparator: (a, b) => patientName(a).localeCompare(patientName(b)), minWidth: 175 },
      {
        field: "name",
        headerName: "Package",
        minWidth: 262,
        flex: 1.6,
        tooltipField: "name",
        cellRenderer: ({ data }: ICellRendererParams<Row>) => data && <TwoLines top={data.name} below={isSeveral(branch) ? branchName(data.branchId) : `Bought ${formatDate(data.purchasedOn)}`} />,
      },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: true, context: { exportHidden: true } },
      { field: "left", headerName: "Sessions", cellRenderer: SessionsCell, minWidth: 145 },
      { field: "usedSessions", headerName: "Used", hide: true, context: { exportHidden: true } },
      { field: "totalSessions", headerName: "Total", hide: true, context: { exportHidden: true } },
      { field: "amount", headerName: "Price", valueFormatter: inrFormatter, minWidth: 95, cellClass: "tabular-nums" },
      { field: "purchasedOn", headerName: "Bought on", valueFormatter: dateFormatter, hide: true, context: { exportHidden: true } },
      { field: "validTill", headerName: "Valid till", valueFormatter: dateFormatter, cellRenderer: ValidCell, minWidth: 115 },
      {
        colId: "view",
        headerName: "",
        pinned: "right",
        width: 158,
        minWidth: 158,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Row>) =>
          data && (
            <div className="flex h-full items-center justify-between gap-1.5 leading-none">
              {data.state === "Active" ? (
                <Button size="sm" variant="ghost" className="bg-primary/10 text-[13px]! text-primary hover:bg-primary hover:text-primary-foreground" title="Use one session; the patient confirms with a code" onClick={() => setClosingId(data.id)}>
                  <KeyRound /> Session
                </Button>
              ) : (
                <span className={cn("inline-flex h-6 items-center rounded-full px-2 text-xs font-medium", data.state === "Expired" ? "bg-rose-500/10 text-rose-700 dark:text-rose-300" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300")}>{data.state}</span>
              )}
              <Button asChild variant="ghost" size="icon-sm" className="bg-muted" title="Open patient's packages">
                <Link href={`${base}/patients/${data.patientId}?tab=packages`} prefetch={false} aria-label={`Packages of ${patientName(data.patientId)}`}>
                  <Eye />
                </Link>
              </Button>
            </div>
          ),
      },
    ],
    [branch, base]
  )

  return (
    <OneScreen title="Packages">
      <div className="flex shrink-0">
        <StatStrip label="Show" value={filter} onChange={setFilter} stats={(Object.keys(FILTERS) as Filter[]).map((id) => ({ ...FILTERS[id], id, value: rows.filter(FILTERS[id].match).length }))} />
      </div>
      <div className="flex min-h-0 flex-1 gap-3 max-lg:flex-col">
        <DataGrid
          fill
          className="min-w-0"
          rowData={shown}
          columnDefs={columnDefs}
          gridOptions={GRID}
          exportName="packages"
          searchPlaceholder="Search patient or package…"
          toolbar={
            treatment && (
              <Button variant="outline" size="sm" onClick={() => setTreatment(null)}>
                {procedureName(treatment)} <X aria-label="Show all treatments" />
              </Button>
            )
          }
        />

        <aside className="flex shrink-0 flex-col gap-3 lg:w-[300px] lg:overflow-y-auto">
          <section className="relative shrink-0 overflow-hidden rounded-2xl bg-linear-to-br from-primary to-sidebar p-4 text-white shadow-sm">
            <Sparkles className="absolute -top-3 -right-3 size-24 text-white/10" aria-hidden />
            <p className="text-xs text-white/75">Sessions still to be done</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight tabular-nums">{sessionsLeft}</p>
            <p className="text-xs text-white/75">Worth {formatINRCompact(total((r) => r.valueLeft))}, already sold</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-chart-3 transition-[width] duration-700" style={{ width: `${sessionsSold ? ((sessionsSold - sessionsLeft) / sessionsSold) * 100 : 0}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-white/75">
              <b className="font-semibold text-white">{sessionsSold - sessionsLeft}</b> of {sessionsSold} done in active packages
            </p>
          </section>

          <Pane icon={Hourglass} tone="amber" title="Next to end" note="Call them before the sessions are lost" className="shrink-0" bodyClassName="p-1.5">
            <ul>
              {active.slice(0, 4).map((r) => {
                const patient = getPatient(r.patientId)
                return (
                  <li key={r.id}>
                    <Link href={`${base}/patients/${r.patientId}?tab=packages`} prefetch={false} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                      {patient && <PatientAvatar patient={patient} className="size-8" />}
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[13px] font-medium">{patient?.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{r.name}</span>
                      </span>
                      <span className="text-right text-xs leading-tight whitespace-nowrap">
                        <b className="block font-semibold">{r.left} sessions</b>
                        <span className={r.daysLeft <= SOON_DAYS ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}>{daysText(r.daysLeft)}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
              {!active.length && <li className="px-2 py-3 text-center text-[13px] text-muted-foreground">No active packages</li>}
            </ul>
          </Pane>

          <Pane icon={Package} tone="violet" title="Most sold" note="Click one to see its packages" className="shrink-0" bodyClassName="p-1.5">
            {treatments.map((t) => (
              <button key={t.id} type="button" aria-pressed={treatment === t.id} onClick={() => setTreatment(treatment === t.id ? null : t.id)} className={cn("block w-full space-y-1 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", treatment === t.id && "bg-primary/10 ring-1 ring-primary/40 ring-inset")}>
                <span className="flex justify-between gap-2 text-[13px]">
                  <span className="truncate">{procedureName(t.id)}</span>
                  <b className="font-semibold tabular-nums">{t.count}</b>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-violet-500" style={{ width: `${(t.count / treatments[0].count) * 100}%` }} />
                </span>
              </button>
            ))}
            {!treatments.length && <p className="px-2 py-3 text-center text-[13px] text-muted-foreground">Nothing sold yet</p>}
          </Pane>
        </aside>
      </div>
      {closing && <SessionDialog key={closing.id} pkg={closing} onClose={() => setClosingId(null)} />}
    </OneScreen>
  )
}
