"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CircleAlert,
  IndianRupee,
  Star,
  UserPlus,
  Wallet,
} from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DonutChart, RevenueTrendChart } from "@/components/charts"
import { DateRangeFilter, rangeDays, type DateRangeValue } from "@/components/date-range-filter"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  addDays,
  appointments,
  branchName,
  feedback,
  getRoom,
  inBranch,
  inventory,
  invoices,
  NOW_TIME,
  patientName,
  patients,
  procedureName,
  revenueByCategory,
  revenueByDay,
  staffName,
  sumInvoices,
  TODAY,
} from "@/lib/data"
import { formatDate, formatINR, formatINRCompact, formatPercent, formatTime } from "@/lib/format"
import type { AppointmentStatus } from "@/lib/types"
import { availableStock, stockState } from "@/lib/stock"

const LIVE: AppointmentStatus[] = ["Arrived", "Waiting", "In Session", "Completed"]

export function AdminDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    from: addDays(TODAY, -29),
    to: TODAY,
  })
  const days = rangeDays(dateRange)

  const data = useMemo(() => {
    const inRangeAppts = inBranch(appointments, branch)
      .filter((a) => a.date >= dateRange.from && a.date <= dateRange.to)
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    const rangeInv = sumInvoices(inBranch(invoices, branch).filter((i) => i.date >= dateRange.from && i.date <= dateRange.to))
    const pendingAll = sumInvoices(inBranch(invoices, branch).filter((i) => i.date >= dateRange.from && i.date <= dateRange.to)).pending
    const newPatients = inBranch(patients, branch).filter((p) => p.registeredOn >= dateRange.from && p.registeredOn <= dateRange.to).length
    const lowStock = inBranch(inventory, branch).filter((i) => stockState(i, TODAY) !== "In stock")
    const recentFeedback = inBranch(feedback, branch).filter((f) => f.date >= dateRange.from && f.date <= dateRange.to).slice(0, 4)
    const fbInRange = inBranch(feedback, branch).filter((f) => f.date >= dateRange.from && f.date <= dateRange.to)
    const avgRating = fbInRange.length ? fbInRange.reduce((s, f) => s + f.rating, 0) / fbInRange.length : 0
    const categories = revenueByCategory(branch, dateRange.from, dateRange.to)
    const noShowCount = inRangeAppts.filter((a) => a.status === "No Show").length
    const noShow = inRangeAppts.length ? noShowCount / inRangeAppts.length : 0
    return {
      today: inRangeAppts,
      todayInv: rangeInv,
      pendingAll,
      newPatients,
      lowStock,
      recentFeedback,
      avgRating,
      categories,
      trend: revenueByDay(branch, days, dateRange.to, dateRange.from),
      noShow,
      upcoming: inRangeAppts.filter((a) => !["Cancelled", "No Show", "Completed"].includes(a.status)).slice(0, 7),
      statusCounts: LIVE.map((s) => ({ status: s, count: inRangeAppts.filter((a) => a.status === s).length })),
    }
  }, [branch, dateRange, days])

  const catTotal = data.categories.reduce((s, c) => s + c.revenue, 0)

  return (
    <>
      <PageHeader
        title={branch === "all" ? "Group dashboard" : `Good afternoon — ${branchName(branch)}`}
        description={`${formatDate(dateRange.from)} to ${formatDate(dateRange.to)} · live as of ${formatTime(NOW_TIME)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <Button variant="outline" asChild>
              <Link href={`${base}/patients`}>
                <UserPlus /> Register patient
              </Link>
            </Button>
            <Button asChild>
              <Link href={`${base}/appointments`}>
                <CalendarDays /> New appointment
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={`Appointments (${days}d)`}
          value={data.today.length}
          icon={CalendarDays}
          hint={`${data.today.filter((a) => LIVE.includes(a.status)).length} checked in`}
        />
        <StatCard
          label={`Collected (${days}d)`}
          value={formatINRCompact(data.todayInv.collected)}
          icon={IndianRupee}
          tone="success"
          hint={`${days} day${days > 1 ? "s" : ""} selected`}
        />
        <StatCard label="Pending dues" value={formatINRCompact(data.pendingAll)} icon={Wallet} tone="warning" hint="Reminders automated" />
        <StatCard label={`New patients (${days}d)`} value={data.newPatients} icon={UserPlus} tone="info" hint="Online, QR & walk-in" />
        <StatCard label={`No-show rate (${days}d)`} value={formatPercent(data.noShow, 1)} icon={CircleAlert} tone="danger" hint="Target < 6%" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Collections — {days} days</CardTitle>
            <CardDescription>Split by payment mode ({dateRange.from} to {dateRange.to})</CardDescription>
          </CardHeader>
          <CardContent>
            <RevenueTrendChart data={data.trend} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sales by category</CardTitle>
            <CardDescription>Last 30 days, before tax</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart data={data.categories} nameKey="category" valueKey="revenue" centerLabel="Total" centerValue={formatINRCompact(catTotal)} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Up next</CardTitle>
            <CardDescription>Remaining appointments today</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href={`${base}/appointments`}>
                  Appointments <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="mb-3 grid grid-cols-4 gap-2">
              {data.statusCounts.map((s) => (
                <div key={s.status} className="rounded-lg border bg-muted/40 p-2.5">
                  <p className="text-xl font-semibold tabular-nums">{s.count}</p>
                  <StatusBadge status={s.status} />
                </div>
              ))}
            </div>
            {data.upcoming.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted/50">
                <span className="w-16 font-mono text-xs text-muted-foreground">{formatTime(a.start)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{patientName(a.patientId)}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {procedureName(a.procedureId)} · {staffName(a.doctorId)} · {getRoom(a.roomId)?.name}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>{data.lowStock.length} items at or below reorder level</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`${base}/inventory`}>View</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.lowStock.slice(0, 4).map((i) => (
                <div key={i.id + i.branchId} className="flex items-center justify-between text-sm">
                  <span className="truncate">{i.name}</span>
                  <span className="shrink-0 font-mono text-xs text-rose-600 dark:text-rose-400">
                    {availableStock(i, TODAY)} / {i.reorderLevel} {i.unit}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Feedback <Star className="size-4 fill-amber-400 text-amber-400" /> {data.avgRating.toFixed(1)}
              </CardTitle>
              <CardDescription>Latest patient reviews</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recentFeedback.slice(0, 3).map((f) => (
                <div key={f.id} className="space-y-0.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{patientName(f.patientId)}</span>
                    <span className="text-amber-500">{"★".repeat(f.rating)}<span className="text-muted">{"★".repeat(5 - f.rating)}</span></span>
                  </div>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{f.comment}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="size-4 text-primary" /> Today at a glance
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Billed today</p>
            <p className="text-lg font-semibold tabular-nums">{formatINR(data.todayInv.billed)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Package sessions deducted</p>
            <p className="text-lg font-semibold tabular-nums">
              {inBranch(invoices, branch).filter((i) => i.date === TODAY && i.mode === "Package").length}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Outstanding today</p>
            <p className="text-lg font-semibold tabular-nums">{formatINR(data.todayInv.pending)}</p>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
