"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { ArrowRight, CircleAlert, Eye, Package, QrCode, UserPlus, Users } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, StatusCell, TagsCell } from "@/components/grid-cells"
import { PatientAvatar } from "@/components/patient-avatar"
import { matchesFilters, NO_FILTERS, PatientActiveFilters, PatientDateFilter, PatientFilterSheet } from "@/components/patient-filters"
import { RegisterPatientDialog } from "@/components/register-patient-dialog"
import { SelfRegistrationDialog } from "@/components/self-registration-dialog"
import { usePatients } from "@/components/use-patients"
import { addDays, branchName, inBranch, TODAY } from "@/lib/data"
import { formatINRCompact, formatNumber } from "@/lib/format"
import type { Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

const GRID_OPTIONS: GridOptions<Patient> = {
  rowHeight: 60,
  // Filtering lives in the filter panel, so the headers only sort.
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 110, cellStyle: { lineHeight: "58px" } },
}

function PatientCell({ data }: ICellRendererParams<Patient>) {
  if (!data) return null
  return (
    <div className="flex h-full items-center gap-3">
      <PatientAvatar patient={data} />
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{data.name}</div>
        <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{data.uhid}</div>
      </div>
    </div>
  )
}

export function PatientsModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const router = useRouter()
  const patients = usePatients()
  const rows = useMemo(() => inBranch(patients, branch), [patients, branch])
  const [filters, setFilters] = useState(NO_FILTERS)
  // A branch picked in the panel only applies while all branches are shown.
  const applied = useMemo(() => (branch === "all" ? filters : { ...filters, lists: { ...filters.lists, branch: undefined } }), [filters, branch])
  const visible = useMemo(() => rows.filter((p) => matchesFilters(p, applied)), [rows, applied])
  const filterProps = { patients: rows, value: applied, onChange: setFilters, shown: visible.length }

  const columnDefs = useMemo<ColDef<Patient>[]>(
    () => [
      {
        field: "name",
        headerName: "Patient",
        cellRenderer: PatientCell,
        // Lets the search box find UHIDs, and mobiles typed without spaces.
        getQuickFilterText: (p) => `${p.data.name} ${p.data.uhid} ${p.data.phone.replace(/\D/g, "")}`,
        minWidth: 240,
        pinned: "left",
      },
      { field: "phone", headerName: "Mobile", minWidth: 150 },
      { field: "gender", maxWidth: 110 },
      { field: "age", maxWidth: 90 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all", minWidth: 140 },
      { field: "lastVisit", headerName: "Last visit", valueFormatter: dateFormatter, sort: "desc", minWidth: 130 },
      { field: "visits", maxWidth: 100 },
      { field: "totalSpent", headerName: "Lifetime value", valueFormatter: inrFormatter, minWidth: 125 },
      {
        field: "pendingDue",
        headerName: "Due",
        valueFormatter: inrFormatter,
        cellClass: (p) => (p.value > 0 ? "text-rose-600 dark:text-rose-400 font-medium" : "text-muted-foreground"),
      },
      { field: "loyaltyPoints", headerName: "Points", maxWidth: 110 },
      { field: "source", minWidth: 120 },
      { field: "tags", cellRenderer: TagsCell, cellDataType: false, minWidth: 250, sortable: false },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
      {
        colId: "view",
        headerName: "View",
        pinned: "right",
        width: 72,
        minWidth: 72,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Patient>) =>
          data && (
            <div className="flex h-full items-center">
              <Link
                href={`${base}/patients/${data.id}`}
                prefetch={false}
                title="View profile"
                aria-label={`View ${data.name}`}
                className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary transition-colors outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Eye className="size-4" />
              </Link>
            </div>
          ),
      },
    ],
    [branch, base]
  )

  const due = rows.reduce((s, p) => s + p.pendingDue, 0)
  const stats = [
    { label: "Total patients", value: formatNumber(rows.length), icon: Users, tone: "bg-primary/10 text-primary", hint: "Includes migrated records" },
    { label: "New in 30 days", value: formatNumber(rows.filter((p) => p.registeredOn >= addDays(TODAY, -29)).length), icon: UserPlus, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
    { label: "Package holders", value: formatNumber(rows.filter((p) => p.tags.includes("Package holder")).length), icon: Package, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
    { label: "Outstanding dues", value: formatINRCompact(due), icon: CircleAlert, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  ]

  return (
    <>
      <h1 className="sr-only">Patients</h1>
      <div className="flex flex-wrap items-center gap-3">
        <dl className="grid flex-1 grid-cols-2 rounded-2xl border bg-card shadow-xs max-xl:basis-full lg:h-13 lg:grid-cols-4 lg:divide-x">
          {stats.map((s) => (
            <div key={s.label} className="flex items-center gap-2.5 px-3 py-1.5" title={s.hint}>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", s.tone)}>
                <s.icon className="size-4" />
              </span>
              <div className="flex min-w-0 flex-col-reverse">
                <dt className="truncate text-xs text-muted-foreground">{s.label}</dt>
                <dd className="text-base leading-tight font-semibold tabular-nums">{s.value}</dd>
              </div>
            </div>
          ))}
        </dl>
          <SelfRegistrationDialog>
            <button className="group flex h-13 items-center gap-3 rounded-2xl border bg-card py-2 pr-4 pl-2 text-left shadow-xs transition-all outline-none hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px">
              <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-sidebar text-white">
                <QrCode className="size-[18px]" />
                {/* Scanner line that sweeps down the code on hover. */}
                <span className="absolute inset-x-1 top-1/2 h-0.5 -translate-y-5 rounded-full bg-chart-3 shadow-[0_0_6px_var(--chart-3)] transition-transform duration-700 group-hover:translate-y-5" />
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-semibold">Self-registration QR</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">Patient scans and fills</span>
              </span>
            </button>
          </SelfRegistrationDialog>
          <RegisterPatientDialog defaultBranch={branch} base={base}>
            <button className="group flex h-13 items-center gap-3 rounded-2xl bg-linear-to-br from-primary to-sidebar py-2 pr-4 pl-2 text-left text-white shadow-sm transition-all outline-none hover:shadow-lg hover:shadow-primary/25 focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-chart-3 text-slate-900 transition-transform duration-300 group-hover:scale-105">
                <UserPlus className="size-[18px]" />
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-semibold">Register patient</span>
                <span className="mt-0.5 block text-xs text-white/75">Add at the front desk</span>
              </span>
              <ArrowRight className="ml-1 size-4 text-white/75 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
          </RegisterPatientDialog>
      </div>
      <DataGrid
        rowData={visible}
        columnDefs={columnDefs}
        height={620}
        gridOptions={GRID_OPTIONS}
        toolbar={
          <>
            <PatientDateFilter value={applied} onChange={setFilters} />
            <PatientFilterSheet {...filterProps} singleBranch={branch !== "all"} />
          </>
        }
        subToolbar={<PatientActiveFilters {...filterProps} />}
        searchPlaceholder="Search name, UHID, phone…"
        exportName="patients"
        onRowClicked={(p) => router.push(`${base}/patients/${p.id}`)}
      />
    </>
  )
}
