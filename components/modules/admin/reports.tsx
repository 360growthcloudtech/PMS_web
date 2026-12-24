"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { FileSpreadsheet, FileText } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DonutChart, RevenueTrendChart, SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { DateRangeFilter, rangeDays, type DateRangeValue } from "@/components/date-range-filter"
import { dateFormatter, inrFormatter, ProgressCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  addDays,
  appointments,
  branches,
  branchName,
  staff,
  doctorUtilisationAndSegments,
  inBranch,
  managerTargetsByBucket,
  MARKET_BUCKETS,
  misReport,
  packages,
  procedures,
  productSalesReport,
  revenueByCategory,
  revenueByDay,
  revenueByDoctor,
  therapistHoursUtilisation,
  therapistServiceUtilisation,
  TODAY,
  zoneTargetVsAchievement,
} from "@/lib/data"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { roomUtilisation } from "@/lib/rooms"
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
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    from: addDays(TODAY, -29),
    to: TODAY,
  })
  const [misGranularity, setMisGranularity] = useState<"monthly" | "weekly" | "daily" | "hourly">("daily")
  const [managerBranch, setManagerBranch] = useState(branch === "all" ? branches[0].id : branch)
  const effectiveManagerBranch = branch === "all" ? managerBranch : branch
  const days = rangeDays(dateRange)
  const from = dateRange.from
  const to = dateRange.to

  const daily = useMemo(() => revenueByDay(branch, days, to, from), [branch, days, from, to])
  const categories = useMemo(() => revenueByCategory(branch, from, to), [branch, from, to])
  const byDoctor = useMemo(() => revenueByDoctor(branch, from, to), [branch, from, to])
  const hoursUtil = useMemo(() => therapistHoursUtilisation(branch, days, from, to), [branch, days, from, to])
  const serviceUtil = useMemo(() => therapistServiceUtilisation(branch, days, from, to), [branch, days, from, to])
  const roomRows = useMemo(() => roomUtilisation(appointments, branch, from, to, days), [branch, from, to, days])
  const docSegments = useMemo(() => doctorUtilisationAndSegments(branch, from, to), [branch, from, to])
  const productSales = useMemo(() => productSalesReport(branch, from, to), [branch, from, to])
  const misRows = useMemo(() => misReport(branch, misGranularity, from, to), [branch, misGranularity, from, to])
  const zoneRows = useMemo(() => zoneTargetVsAchievement(from, to), [from, to])
  const managerView = useMemo(() => managerTargetsByBucket(effectiveManagerBranch, from, to), [effectiveManagerBranch, from, to])

  const noShow = useMemo(() => {
    const past = inBranch(appointments, branch).filter((a) => a.date >= from && a.date <= to)
    const byDoc = inBranch(staff.filter((s) => s.role === "doctor"), branch).map((d) => {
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
  const roomCols = useMemo<ColDef<(typeof roomRows)[number]>[]>(
    () => [
      { field: "room", minWidth: 160 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "type" },
      { field: "bookings", maxWidth: 130 },
      { field: "hours", headerName: "Hours booked", maxWidth: 150 },
      { field: "utilisation", cellRenderer: ProgressCell, minWidth: 180, sort: "desc" },
      { field: "status", headerName: "Condition", valueFormatter: (p) => (p.value === "Maintenance" ? "Under maintenance" : "In use") },
    ],
    [branch]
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
  const utilCols = useMemo<ColDef<(typeof hoursUtil)[number]>[]>(
    () => [
      { field: "therapist", minWidth: 170, pinned: "left" },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value) },
      { field: "availableHours", headerName: "Available hrs", maxWidth: 125 },
      { field: "bookedHours", headerName: "Booked hrs", maxWidth: 115 },
      { field: "workedHours", headerName: "Worked hrs", maxWidth: 115 },
      { field: "sessions", maxWidth: 100 },
      { field: "utilisation", headerName: "Utilisation", cellRenderer: ProgressCell, minWidth: 180, sort: "desc" },
    ],
    []
  )
  const serviceUtilCols = useMemo<ColDef<(typeof serviceUtil)[number]>[]>(
    () => [
      { field: "therapist", minWidth: 160, pinned: "left" },
      { field: "service", minWidth: 210 },
      { field: "category", maxWidth: 110 },
      { field: "sessions", maxWidth: 100 },
      { field: "hours", headerName: "Time (hrs)", maxWidth: 110, sort: "desc" },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
    ],
    [branch]
  )
  const docSegmentCols = useMemo<ColDef<(typeof docSegments)[number]>[]>(
    () => [
      { field: "doctor", minWidth: 180, pinned: "left" },
      { field: "availableHours", headerName: "Avail. hrs", maxWidth: 105 },
      { field: "bookedHours", headerName: "Booked hrs", maxWidth: 110 },
      { field: "utilisation", headerName: "Utilisation", cellRenderer: ProgressCell, minWidth: 160 },
      { field: "totalRevenue", headerName: "Total sales", valueFormatter: inrFormatter, sort: "desc" },
      ...MARKET_BUCKETS.map((b) => ({
        colId: b,
        headerName: b,
        valueGetter: (p: { data?: Record<string, unknown> }) => Number(p.data?.[b] ?? 0),
        valueFormatter: inrFormatter,
        minWidth: 150,
      })),
    ],
    []
  )
  const productCols = useMemo<ColDef<(typeof productSales)[number]>[]>(
    () => [
      { field: "product", minWidth: 220, pinned: "left" },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "units", headerName: "Units sold", maxWidth: 110 },
      { field: "avgRate", headerName: "Unit price", valueFormatter: inrFormatter, maxWidth: 120 },
      { field: "gstAmount", headerName: "GST", valueFormatter: inrFormatter, maxWidth: 110 },
      { field: "revenue", headerName: "Total sales", valueFormatter: inrFormatter, sort: "desc" },
    ],
    [branch]
  )
  const misCols = useMemo<ColDef<(typeof misRows)[number]>[]>(
    () => [
      { field: "period", headerName: "Period", minWidth: 160, pinned: "left" },
      { field: "appointments", maxWidth: 125 },
      { field: "completed", maxWidth: 115 },
      { field: "invoices", maxWidth: 110 },
      { field: "avgTicket", headerName: "Avg ticket", valueFormatter: inrFormatter },
      { field: "revenue", valueFormatter: inrFormatter, cellClass: "font-semibold" },
    ],
    []
  )
  const zoneCols = useMemo<ColDef<(typeof zoneRows)[number]>[]>(
    () => [
      { field: "zone", minWidth: 100, pinned: "left", cellClass: "font-semibold" },
      { field: "branches", minWidth: 180 },
      { field: "treatmentTarget", headerName: "Treatment Target", valueFormatter: inrFormatter },
      { field: "treatmentAchieved", headerName: "Treatment Ach.", valueFormatter: inrFormatter },
      { field: "treatmentPct", headerName: "Treatment %", cellRenderer: ProgressCell, minWidth: 150 },
      { field: "productTarget", headerName: "Product Target", valueFormatter: inrFormatter },
      { field: "productAchieved", headerName: "Product Ach.", valueFormatter: inrFormatter },
      { field: "productPct", headerName: "Product %", cellRenderer: ProgressCell, minWidth: 150 },
      { field: "sessionTarget", headerName: "Session Target", maxWidth: 130 },
      { field: "sessionAchieved", headerName: "Session Ach.", maxWidth: 120 },
      { field: "sessionPct", headerName: "Session %", cellRenderer: ProgressCell, minWidth: 150 },
    ],
    []
  )
  const managerCols = useMemo<ColDef<(typeof managerView.rows)[number]>[]>(
    () => [
      { field: "bucket", headerName: "Market bucket", minWidth: 230, pinned: "left" },
      { field: "target", valueFormatter: inrFormatter },
      { field: "achieved", valueFormatter: inrFormatter },
      { field: "variance", valueFormatter: inrFormatter, cellClass: (p) => (p.value < 0 ? "text-rose-600" : "text-emerald-600") },
      { field: "pct", headerName: "Achievement", cellRenderer: ProgressCell, minWidth: 180, sort: "desc" },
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
        description={`${branch === "all" ? "All branches" : branchName(branch)} · ${dateRange.from} to ${dateRange.to} · Applies to all tabs.`}
        actions={<DateRangeFilter value={dateRange} onChange={setDateRange} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Collected" value={formatINRCompact(totals.total)} tone="success" />
        <StatCard label="UPI" value={formatINRCompact(totals.upi)} hint={formatPercent(totals.upi / Math.max(1, totals.total))} />
        <StatCard label="Card" value={formatINRCompact(totals.card)} hint={formatPercent(totals.card / Math.max(1, totals.total))} />
        <StatCard label="Cash" value={formatINRCompact(totals.cash)} hint={formatPercent(totals.cash / Math.max(1, totals.total))} />
        <StatCard label="Pending" value={formatINRCompact(totals.pending)} tone="warning" />
      </div>

      <Tabs defaultValue="daily">
        <TabsList className="h-auto! flex-wrap justify-start [&>button]:h-7 [&>button]:flex-none">
          <TabsTrigger value="daily">Day-wise billing</TabsTrigger>
          <TabsTrigger value="category">Category-wise</TabsTrigger>
          <TabsTrigger value="doctor">Doctor utilisation &amp; segments</TabsTrigger>
          <TabsTrigger value="utilisation">Therapist utilisation</TabsTrigger>
          <TabsTrigger value="rooms">Room utilisation</TabsTrigger>
          <TabsTrigger value="products">Product sales</TabsTrigger>
          <TabsTrigger value="mis">MIS (M/W/D/H)</TabsTrigger>
          <TabsTrigger value="zone">Zone dashboard</TabsTrigger>
          <TabsTrigger value="manager">Clinic Manager view</TabsTrigger>
          <TabsTrigger value="packages">Package balance</TabsTrigger>
          <TabsTrigger value="noshow">No-show rate</TabsTrigger>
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

        <TabsContent value="doctor" className="mt-2 space-y-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Revenue by doctor</CardTitle>
                <CardDescription>Total collections &amp; utilisation across the 10 market buckets</CardDescription>
              </CardHeader>
              <CardContent>
                <SimpleBarChart data={byDoctor.slice(0, 10)} xKey="doctor" layout="vertical" className="h-80 w-full" bars={[{ key: "revenue", label: "Revenue" }]} />
              </CardContent>
            </Card>
            <DataGrid rowData={byDoctor} columnDefs={docCols} height={360} exportName="doctor-revenue" hideSearch toolbar={<ExportButtons name="doctor-revenue" />} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Doctor utilisation &amp; segment-wise sales (10 market buckets)</CardTitle>
              <CardDescription>Booked vs available hours and revenue split per market bucket (e.g. Laser Hair Reduction)</CardDescription>
            </CardHeader>
            <CardContent>
              <DataGrid rowData={docSegments} columnDefs={docSegmentCols} height={360} exportName="doctor-utilisation-segments" hideSearch toolbar={<ExportButtons name="doctor-utilisation-segments" />} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="utilisation" className="mt-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Therapist hours utilisation</CardTitle>
              <CardDescription>Booked and worked hours against available shift hours</CardDescription>
            </CardHeader>
            <CardContent>
              <DataGrid rowData={hoursUtil} columnDefs={utilCols} autoHeight exportName="therapist-hours-utilisation" hideSearch toolbar={<ExportButtons name="therapist-hours-utilisation" />} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Therapist service-wise utilisation</CardTitle>
              <CardDescription>Time (hours) and sessions delivered per service, per therapist</CardDescription>
            </CardHeader>
            <CardContent>
              <DataGrid rowData={serviceUtil} columnDefs={serviceUtilCols} height={420} exportName="therapist-service-utilisation" searchPlaceholder="Search therapist or service…" toolbar={<ExportButtons name="therapist-service-utilisation" />} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms" className="mt-2 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Average utilisation" value={formatPercent(roomRows.reduce((s, r) => s + r.utilisation, 0) / Math.max(1, roomRows.length))} tone="info" />
            <StatCard label="Room bookings" value={roomRows.reduce((s, r) => s + r.bookings, 0)} />
            <StatCard label="Under maintenance" value={roomRows.filter((r) => r.status === "Maintenance").length} hint={`of ${roomRows.length} rooms, now`} tone="warning" />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Room &amp; OT utilisation</CardTitle>
              <CardDescription>Booked hours against opening hours (9 AM to 8 PM, every day in the range)</CardDescription>
            </CardHeader>
            <CardContent>
              <DataGrid rowData={roomRows} columnDefs={roomCols} height={420} exportName="room-utilisation" hideSearch toolbar={<ExportButtons name="room-utilisation" />} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products" className="mt-2 space-y-4">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Top retail products by revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <SimpleBarChart data={productSales.slice(0, 8)} xKey="product" layout="vertical" className="h-72 w-full" bars={[{ key: "revenue", label: "Revenue" }]} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Product sales summary</CardTitle>
                <CardDescription>Detailed retail &amp; homecare SKU performance</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <StatCard label="Total product revenue" value={formatINRCompact(productSales.reduce((s, p) => s + p.revenue, 0))} tone="success" />
                <StatCard label="Total units sold" value={productSales.reduce((s, p) => s + p.units, 0)} tone="info" />
              </CardContent>
            </Card>
          </div>
          <DataGrid rowData={productSales} columnDefs={productCols} height={380} exportName="product-sales" searchPlaceholder="Search product…" toolbar={<ExportButtons name="product-sales" />} />
        </TabsContent>

        <TabsContent value="mis" className="mt-2 space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>MIS Report ({misGranularity.toUpperCase()})</CardTitle>
                <CardDescription>Monthly, Weekly, Daily and Hourly operational &amp; revenue breakdown</CardDescription>
              </div>
              <ToggleGroup type="single" variant="outline" size="sm" value={misGranularity} onValueChange={(v) => v && setMisGranularity(v as typeof misGranularity)}>
                <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
                <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
                <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
                <ToggleGroupItem value="hourly">Hourly</ToggleGroupItem>
              </ToggleGroup>
            </CardHeader>
            <CardContent>
              <SimpleBarChart data={misRows} xKey="period" className="h-72 w-full" bars={[{ key: "revenue", label: "Revenue" }]} />
            </CardContent>
          </Card>
          <DataGrid rowData={misRows} columnDefs={misCols} autoHeight exportName={`mis-${misGranularity}`} hideSearch toolbar={<ExportButtons name={`mis-${misGranularity}`} />} />
        </TabsContent>

        <TabsContent value="zone" className="mt-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Zone Dashboard (North · South · West · East)</CardTitle>
              <CardDescription>Treatment, Product and Session Target vs Achievement across all four zones</CardDescription>
            </CardHeader>
            <CardContent>
              <SimpleBarChart
                data={zoneRows}
                xKey="zone"
                className="h-72 w-full"
                bars={[
                  { key: "treatmentTarget", label: "Treatment Target", color: "var(--chart-3)" },
                  { key: "treatmentAchieved", label: "Treatment Achieved", color: "var(--chart-1)" },
                ]}
              />
            </CardContent>
          </Card>
          <DataGrid rowData={zoneRows} columnDefs={zoneCols} autoHeight exportName="zone-target-vs-achievement" hideSearch toolbar={<ExportButtons name="zone-target-vs-achievement" />} />
        </TabsContent>

        <TabsContent value="manager" className="mt-2 space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Clinic Manager View — Target vs Achievement</CardTitle>
                  <Badge variant="secondary">Role-based access: Branch Manager</Badge>
                </div>
                <CardDescription>
                  Each Clinic Manager views only their clinic&apos;s Target vs Achievement by 10 market buckets + Session Target vs Achievement.
                </CardDescription>
              </div>
              {branch === "all" && (
                <Select value={effectiveManagerBranch} onValueChange={setManagerBranch}>
                  <SelectTrigger size="sm" className="w-52">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name} · {b.manager}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Session Target" value={managerView.sessionTarget} />
              <StatCard label="Session Achievement" value={managerView.sessionAchieved} tone="success" />
              <StatCard label="Session % Achieved" value={formatPercent(managerView.sessionPct, 1)} tone="info" />
            </CardContent>
          </Card>
          <DataGrid rowData={managerView.rows} columnDefs={managerCols} autoHeight exportName="clinic-manager-targets" hideSearch toolbar={<ExportButtons name="clinic-manager-targets" />} />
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
      </Tabs>
    </>
  )
}
