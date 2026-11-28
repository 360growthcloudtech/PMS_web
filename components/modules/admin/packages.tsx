"use client"

import { useMemo } from "react"
import type { ColDef } from "ag-grid-community"
import { Package, PackageCheck, PackageOpen, Timer } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PatientIdCell, ProgressCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { addDays, branchName, inBranch, packages, TODAY } from "@/lib/data"
import { formatINRCompact } from "@/lib/format"
import type { PatientPackage } from "@/lib/types"

export function PackagesModule() {
  const { branch } = useBranch()
  const rows = useMemo(() => inBranch(packages, branch), [branch])

  const columnDefs = useMemo<ColDef<PatientPackage>[]>(
    () => [
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210, pinned: "left" },
      { field: "name", headerName: "Package", minWidth: 260 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { headerName: "Usage", valueGetter: (p) => (p.data ? p.data.usedSessions / p.data.totalSessions : 0), cellRenderer: ProgressCell, minWidth: 160 },
      { field: "usedSessions", headerName: "Used", maxWidth: 90 },
      { headerName: "Balance", valueGetter: (p) => (p.data ? p.data.totalSessions - p.data.usedSessions : 0), maxWidth: 100, cellClass: "font-medium" },
      { field: "amount", valueFormatter: inrFormatter },
      { field: "purchasedOn", valueFormatter: dateFormatter },
      {
        field: "validTill",
        valueFormatter: dateFormatter,
        cellClass: (p) => (p.value < addDays(TODAY, 30) ? "text-amber-600 font-medium" : ""),
      },
    ],
    [branch]
  )

  const balance = rows.reduce((s, p) => s + (p.totalSessions - p.usedSessions), 0)
  const liability = rows.reduce((s, p) => s + (p.amount / p.totalSessions) * (p.totalSessions - p.usedSessions), 0)

  return (
    <>
      <PageHeader title="Packages" description="Multi-session packages. Each billed procedure deducts one session automatically and shows the balance on screen." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active packages" value={rows.filter((p) => p.usedSessions < p.totalSessions).length} icon={Package} />
        <StatCard label="Sessions outstanding" value={balance} icon={PackageOpen} tone="info" />
        <StatCard label="Completed packages" value={rows.filter((p) => p.usedSessions === p.totalSessions).length} icon={PackageCheck} tone="success" />
        <StatCard label="Unearned revenue" value={formatINRCompact(Math.round(liability))} icon={Timer} tone="warning" hint="Value of unused sessions" />
      </div>
      <DataGrid rowData={rows} columnDefs={columnDefs} height={560} exportName="packages" searchPlaceholder="Search patient or package…" />
    </>
  )
}
