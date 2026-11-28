"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { FileSpreadsheet, FileText } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DonutChart, RevenueTrendChart, SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, ProgressCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  addDays,
  appointments,
  branchName,
  doctors,
  inBranch,
  packages,
  procedures,
  revenueByCategory,
  revenueByDay,
  revenueByDoctor,
  therapistUtilisation,
  TODAY,
} from "@/lib/data"
import { formatINR, formatINRCompact, formatPercent, weekday } from "@/lib/format"

type DayRow = ReturnType<typeof revenueByDay>[number]

function ExportButtons({ name }: { name: string }) {
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => toast.success(`${name}.xlsx generated`, { description: "Server-side export in the full build" })}>
        <FileSpreadsheet /> Excel
      </Button>
      <Button variant="outline" size="sm" onClick={() => toast.success(`${name}.pdf generated`, { description: "Server-side export in the full build" })}>
        <FileText /> PDF
      </Button>
    </>
  )
}

export function ReportsModule() {
  const { branch } = useBranch()
  const [range, setRange] = useState("30")
  const days = Number(range)
  const from = addDays(TODAY, -(days - 1))

  const daily = useMemo(() => revenueByDay(branch, days), [branch, days])
  const categories = useMemo(() => revenueByCategory(branch, from), [branch, from])
  const byDoctor = useMemo(() => revenueByDoctor(branch, from), [branch, from])
  const utilisation = useMemo(() => therapistUtilisation(branch), [branch])

  const noShow = useMemo(() => {
    const past = inBranch(appointments, branch).filter((a) => a.date >= from && a.date < TODAY)
    const byDoc = inBranch(doctors, branch).map((d) => {
      const own = past.filter((a) => a.doctorId === d.id)
      const ns = own.filter((a) => a.status === "No Show").length
      const cancelled = own.filter((a) => a.status === "Cancelled").length
      return { doctor: d.name, total: own.length, noShow: ns, cancelled, rate: own.length ? ns / own.length : 0 }
    })
    const byWeekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => {
      const own = past.filter((a) => weekday(a.date) === w)
      return { day: w, rate: own.length ? (own.filter((a) => a.status === "No Show").length / own.length) * 100 : 0 }
    })
    return { byDoc, byWeekday, overall: past.length ? past.filter((a) => a.status === "No Show").length / past.length : 0 }
  }, [branch, from])

  const packageBalance = useMemo(
    () =>
      procedures
        .map((p) => {
          const pk = inBranch(packages, branch).filter((x) => x.procedureId === p.id)
          return {
            procedure: p.name,
            packages: pk.length,
            sold: pk.reduce((s, x) => s + x.totalSessions, 0),
            used: pk.reduce((s, x) => s + x.usedSessions, 0),
            balance: pk.reduce((s, x) => s + x.totalSessions - x.usedSessions, 0),
            value: Math.round(pk.reduce((s, x) => s + (x.amount / x.totalSessions) * (x.totalSessions - x.usedSessions), 0)),
          }
        })
        .filter((r) => r.packages > 0),
    [branch]
  )

  const totals = daily.reduce((acc, d) => ({ cash: acc.cash + d.cash, card: acc.card + d.card, upi: acc.upi + d.upi, pending: acc.pending + d.pending, total: acc.total + d.total }), { cash: 0, card: 0, upi: 0, pending: 0, total: 0 })

  const dayCols = useMemo<ColDef<DayRow>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, sort: "desc", pinned: "left" },
      { field: "cash", valueFormatter: inrFormatter },
      { field: "card", valueFormatter: inrFormatter },
      { field: "upi", headerName: "UPI", valueFormatter: inrFormatter },
      { field: "pending", valueFormatter: inrFormatter, cellClass: (p) => (p.value > 0 ? "text-rose-600" : "") },
      { field: "total", headerName: "Collected", valueFormatter: inrFormatter, cellClass: "font-semibold" },
    ],
    []
  )
  const docCols = useMemo<ColDef<(typeof byDoctor)[number]>[]>(
    () => [
      { field: "doctor", minWidth: 200 },
      { field: "visits", headerName: "Billed visits" },
      { field: "revenue", valueFormatter: inrFormatter, sort: "desc" },
      { headerName: "Avg / visit", valueGetter: (p) => (p.data ? Math.round(p.data.revenue / Math.max(1, p.data.visits)) : 0), valueFormatter: inrFormatter },
    ],
    []
  )
  const utilCols = useMemo<ColDef<(typeof utilisation)[number]>[]>(
    () => [
      { field: "therapist", minWidth: 180 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value) },
      { field: "sessions", headerName: "Sessions (7 days)" },
      { field: "utilisation", cellRenderer: ProgressCell, minWidth: 200, sort: "desc" },
    ],
    []
  )
  const pkgCols = useMemo<ColDef<(typeof packageBalance)[number]>[]>(
    () => [
      { field: "procedure", minWidth: 240 },
      { field: "packages" },
      { field: "sold", headerName: "Sessions sold" },
      { field: "used", headerName: "Sessions used" },
      { field: "balance", headerName: "Balance", cellClass: "font-semibold" },
      { field: "value", headerName: "Unused value", valueFormatter: inrFormatter, sort: "desc" },
    ],
    []
  )
  const nsCols = useMemo<ColDef<(typeof noShow.byDoc)[number]>[]>(
    () => [
      { field: "doctor", minWidth: 200 },
      { field: "total", headerName: "Appointments" },
      { field: "noShow", headerName: "No-shows" },
      { field: "cancelled" },
      { field: "rate", valueFormatter: (p) => formatPercent(p.value, 1), sort: "desc" },
    ],
    []
  )

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        description={`${branch === "all" ? "All branches" : branchName(branch)} · No more manual Excel work.`}
        actions={
          <ToggleGroup type="single" variant="outline" size="sm" value={range} onValueChange={(v) => v && setRange(v)}>
            <ToggleGroupItem value="7">7 days</ToggleGroupItem>
            <ToggleGroupItem value="30">30 days</ToggleGroupItem>
            <ToggleGroupItem value="45">45 days</ToggleGroupItem>
          </ToggleGroup>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Collected" value={formatINRCompact(totals.total)} tone="success" />
        <StatCard label="UPI" value={formatINRCompact(totals.upi)} hint={formatPercent(totals.upi / Math.max(1, totals.total))} />
        <StatCard label="Card" value={formatINRCompact(totals.card)} hint={formatPercent(totals.card / Math.max(1, totals.total))} />
        <StatCard label="Cash" value={formatINRCompact(totals.cash)} hint={formatPercent(totals.cash / Math.max(1, totals.total))} />
        <StatCard label="Pending" value={formatINRCompact(totals.pending)} tone="warning" />
      </div>

      <Tabs defaultValue="daily">
        <TabsList className="flex-wrap">
          <TabsTrigger value="daily">Day-wise billing</TabsTrigger>
          <TabsTrigger value="category">Category-wise</TabsTrigger>
          <TabsTrigger value="doctor">Doctor-wise revenue</TabsTrigger>
          <TabsTrigger value="packages">Package balance</TabsTrigger>
          <TabsTrigger value="noshow">No-show rate</TabsTrigger>
          <TabsTrigger value="utilisation">Therapist utilisation</TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="mt-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Daily collections by mode</CardTitle>
              <CardDescription>Cash, card, UPI and pending split</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueTrendChart data={daily} showPending />
            </CardContent>
          </Card>
          <DataGrid rowData={daily} columnDefs={dayCols} height={440} exportName="day-wise-billing" hideSearch toolbar={<ExportButtons name="day-wise-billing" />} />
        </TabsContent>

        <TabsContent value="category" className="mt-2 grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Sales by category</CardTitle>
              <CardDescription>e.g. Hair versus Aesthetic</CardDescription>
            </CardHeader>
            <CardContent>
              <DonutChart
                data={categories}
                nameKey="category"
                valueKey="revenue"
                centerLabel="Gross sales"
                centerValue={formatINRCompact(categories.reduce((s, c) => s + c.revenue, 0))}
                className="mx-auto h-80 w-full"
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Category breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {categories.map((c) => {
                const total = categories.reduce((s, x) => s + x.revenue, 0)
                return (
                  <div key={c.category} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{c.category}</span>
                      <span className="tabular-nums">
                        {formatINR(c.revenue)} <span className="text-muted-foreground">· {formatPercent(c.revenue / total)}</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(c.revenue / total) * 100}%` }} />
                    </div>
                  </div>
                )
              })}
              <div className="flex justify-end gap-2 pt-2">
                <ExportButtons name="category-sales" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="doctor" className="mt-2 grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Revenue by doctor</CardTitle>
            </CardHeader>
            <CardContent>
              <SimpleBarChart data={byDoctor.slice(0, 10)} xKey="doctor" layout="vertical" className="h-96 w-full" bars={[{ key: "revenue", label: "Revenue" }]} />
            </CardContent>
          </Card>
          <DataGrid rowData={byDoctor} columnDefs={docCols} height={460} exportName="doctor-revenue" hideSearch toolbar={<ExportButtons name="doctor-revenue" />} />
        </TabsContent>

        <TabsContent value="packages" className="mt-2">
          <DataGrid rowData={packageBalance} columnDefs={pkgCols} autoHeight exportName="package-balance" hideSearch toolbar={<ExportButtons name="package-balance" />} />
        </TabsContent>

        <TabsContent value="noshow" className="mt-2 grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>No-show rate by weekday</CardTitle>
              <CardDescription>Overall {formatPercent(noShow.overall, 1)} in this period</CardDescription>
            </CardHeader>
            <CardContent>
              <SimpleBarChart data={noShow.byWeekday} xKey="day" bars={[{ key: "rate", label: "No-show %", color: "var(--chart-4)" }]} valueFormatter={(v) => `${v.toFixed(1)}%`} />
            </CardContent>
          </Card>
          <DataGrid rowData={noShow.byDoc} columnDefs={nsCols} height={420} exportName="no-show" hideSearch />
        </TabsContent>

        <TabsContent value="utilisation" className="mt-2">
          <DataGrid rowData={utilisation} columnDefs={utilCols} autoHeight exportName="therapist-utilisation" hideSearch toolbar={<ExportButtons name="therapist-utilisation" />} />
        </TabsContent>
      </Tabs>
    </>
  )
}
