"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  CalendarCheck,
  Clock,
  CreditCard,
  DoorOpen,
  QrCode,
  Search,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  branches,
  branchName,
  doctors,
  getPatient,
  getRoom,
  inBranch,
  invoices,
  NOW_TIME,
  patientName,
  patients,
  procedureName,
  rooms,
  staffName,
  sumInvoices,
  TODAY,
} from "@/lib/data"
import { formatINR, formatINRCompact, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export function FrontDeskDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments, updateStatus } = useAppointments()
  const activeBranchId = branch === "all" ? branches[0].id : branch

  const [query, setQuery] = useState("")
  const [showAllQueue, setShowAllQueue] = useState(false)
  const [dateRange, setDateRange] = useState<DateRangeValue>({ from: TODAY, to: TODAY })
  const [qrOpen, setQrOpen] = useState(false)
  const [collectedIds, setCollectedIds] = useState<Record<string, boolean>>({})
  const [handoverNote, setHandoverNote] = useState(
    "VIP patient Ananya Sharma arrives at 1:15 PM for Hydration Boost; pre-consult consent form signed digitally."
  )

  const todays = useMemo(
    () =>
      inBranch(appointments, branch)
        .filter((a) => a.date >= dateRange.from && a.date <= dateRange.to && !["Cancelled", "No Show"].includes(a.status))
        .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    [appointments, branch, dateRange]
  )

  const checkedInCount = todays.filter((a) => ["Arrived", "Waiting", "In Session", "Completed"].includes(a.status)).length
  const upcomingCount = todays.filter((a) => ["Booked", "Confirmed"].includes(a.status)).length
  const waitingCount = todays.filter((a) => ["Arrived", "Waiting"].includes(a.status)).length

  const branchRooms = useMemo(() => inBranch(rooms, branch), [branch])
  const inSessionByRoom = useMemo(() => {
    const map = new Map<string, (typeof todays)[number]>()
    for (const a of todays) {
      if (a.status === "In Session") map.set(a.roomId, a)
    }
    return map
  }, [todays])

  const occupiedCount = branchRooms.filter((r) => inSessionByRoom.has(r.id) || r.status === "Occupied").length
  const freeRooms = branchRooms.filter((r) => !inSessionByRoom.has(r.id) && r.status === "Available")
  const freeSummary = freeRooms.slice(0, 2).map((r) => r.name).join(" & ") || "All busy"

  const todayInvoices = useMemo(
    () => inBranch(invoices, branch).filter((i) => i.date >= dateRange.from && i.date <= dateRange.to),
    [branch, dateRange]
  )
  const todayStats = useMemo(() => sumInvoices(todayInvoices), [todayInvoices])
  const upiTotal = todayInvoices.filter((i) => i.mode === "UPI").reduce((s, i) => s + i.paid, 0)
  const cardTotal = todayInvoices.filter((i) => i.mode === "Card").reduce((s, i) => s + i.paid, 0)

  const { queueRows, totalQueueCount } = useMemo(() => {
    const activeQueue = todays.filter((a) => a.status !== "Completed")
    const q = query.trim().toLowerCase()
    const filtered = q
      ? activeQueue.filter((a, idx) => {
          const p = getPatient(a.patientId)
          const token = `t-${101 + idx}`
          return (
            token.includes(q) ||
            (p?.name.toLowerCase().includes(q) ?? false) ||
            (p?.phone.toLowerCase().includes(q) ?? false) ||
            procedureName(a.procedureId).toLowerCase().includes(q)
          )
        })
      : activeQueue
    return {
      queueRows: showAllQueue ? filtered : filtered.slice(0, 8),
      totalQueueCount: filtered.length,
    }
  }, [todays, query, showAllQueue])

  const branchDoctors = useMemo(() => inBranch(doctors, branch).slice(0, 5), [branch])

  const copayList = useMemo(
    () =>
      inBranch(patients, branch)
        .filter((p) => p.pendingDue > 0 && !collectedIds[p.id])
        .sort((a, b) => b.pendingDue - a.pendingDue)
        .slice(0, 4),
    [branch, collectedIds]
  )

  const consultSuites = branchRooms.filter((r) => r.type === "Consultation").length
  const treatmentRooms = branchRooms.length - consultSuites

  return (
    <>
      <PageHeader
        title="Reception & Live Queue"
        description={`${branch === "all" ? "All branches" : branchName(branch)} · ${treatmentRooms} treatment rooms & ${consultSuites} consult suites active`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <Button variant="outline" onClick={() => setQrOpen(true)}>
              <QrCode /> Scan QR Check-In
            </Button>
            <Button variant="outline" asChild>
              <Link href={`${base}/patients`}>
                <UserPlus /> Walk-In Patient
              </Link>
            </Button>
            <BookAppointmentDialog
              branchId={activeBranchId}
              defaultDate={TODAY}
              trigger={<Button>Book Slot</Button>}
            />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Scheduled Today"
          value={todays.length}
          icon={CalendarCheck}
          hint={`${checkedInCount} checked in · ${upcomingCount} upcoming`}
        />
        <StatCard
          label="Waiting Room"
          value={waitingCount}
          icon={Clock}
          tone="info"
          hint="Avg wait time ~9 mins"
        />
        <StatCard
          label="Rooms Active"
          value={`${occupiedCount} / ${branchRooms.length}`}
          icon={DoorOpen}
          tone="success"
          hint={`${freeSummary} free`}
        />
        <StatCard
          label="Desk Collections"
          value={formatINR(todayStats.collected)}
          icon={CreditCard}
          tone="success"
          hint={`UPI ${formatINRCompact(upiTotal)} · Card ${formatINRCompact(cardTotal)}`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Live Patient Queue</CardTitle>
                <CardDescription>Check in arrivals and assign consultation or procedure rooms</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-52">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search token, phone, name…"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Badge variant="secondary" className="font-mono text-xs">
                  {formatTime(NOW_TIME)}
                </Badge>
                {totalQueueCount > 8 && (
                  <Button size="xs" variant="outline" onClick={() => setShowAllQueue((v) => !v)}>
                    {showAllQueue ? "Show top 8" : `View all (${totalQueueCount})`}
                  </Button>
                )}
                <Button size="xs" variant="ghost" asChild>
                  <Link href={`${base}/live`}>Live board</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Token</th>
                    <th className="px-4 py-2.5 text-left font-medium">Patient &amp; Service</th>
                    <th className="px-4 py-2.5 text-left font-medium">Room / MD</th>
                    <th className="px-4 py-2.5 text-left font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {queueRows.map((a, idx) => {
                    const token = `#T-${101 + idx}`
                    const room = getRoom(a.roomId)
                    const isExpected = a.status === "Booked" || a.status === "Confirmed"
                    const isWaiting = a.status === "Arrived" || a.status === "Waiting"
                    return (
                      <tr key={a.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{token}</td>
                        <td className="px-4 py-3">
                          <Link href={`${base}/patients/${a.patientId}`} className="font-medium hover:underline">
                            {patientName(a.patientId)}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {procedureName(a.procedureId)} · {formatTime(a.start)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{room?.name ?? "—"}</p>
                          <p className="text-xs text-teal-700 dark:text-teal-400">{staffName(a.doctorId)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={isExpected ? "Booked" : a.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isExpected && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => {
                                updateStatus(a.id, "Waiting")
                                toast.success(`${patientName(a.patientId)} checked in`, { description: `${token} moved to Waiting Room` })
                              }}
                            >
                              Check In
                            </Button>
                          )}
                          {isWaiting && (
                            <Button
                              size="xs"
                              onClick={() => {
                                updateStatus(a.id, "In Session")
                                toast.success(`${patientName(a.patientId)} sent to ${room?.name ?? "room"}`)
                              }}
                            >
                              Send to Room
                            </Button>
                          )}
                          {a.status === "In Session" && (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => {
                                updateStatus(a.id, "Completed")
                                toast.success(`Session completed for ${patientName(a.patientId)}`)
                              }}
                            >
                              Complete
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {queueRows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        No matching patients in the live queue.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Room &amp; Suite Live Status</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/rooms`}>Manage rooms</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {branchRooms.slice(0, 8).map((r) => {
                const active = inSessionByRoom.get(r.id)
                const isOccupied = !!active || r.status === "Occupied"
                const isCleaning = r.status === "Cleaning"
                return (
                  <div
                    key={r.id}
                    className={cn(
                      "rounded-xl border p-3 text-sm",
                      isOccupied
                        ? "border-teal-500/40 bg-teal-500/10"
                        : isCleaning
                          ? "border-amber-500/40 bg-amber-500/10"
                          : "bg-muted/30"
                    )}
                  >
                    <p className="font-semibold">{r.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {active
                        ? `Occupied · ${staffName(active.doctorId)}`
                        : isCleaning
                          ? "Sanitizing · Ready soon"
                          : r.status === "Maintenance"
                            ? "Maintenance"
                            : "Available Now"}
                    </p>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Doctor Availability</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/staff`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-3">
              {branchDoctors.map((d) => {
                const docAppts = todays.filter((a) => a.doctorId === d.id)
                const current = docAppts.find((a) => a.status === "In Session")
                const slotsLeft = Math.max(1, 10 - docAppts.length)
                return (
                  <div key={d.id} className="flex items-center justify-between gap-2 border-b pb-2.5 last:border-b-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{d.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {current ? `${getRoom(current.roomId)?.name ?? "Room"} · In Session` : `${d.speciality ?? "Consult"} · Available`}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 bg-teal-500/12 text-teal-700 dark:text-teal-300">
                      {slotsLeft} slots left
                    </Badge>
                  </div>
                )
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pending Co-Pay Reminders</CardTitle>
              <CardDescription>Collect balance before procedure check-in</CardDescription>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/billing`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {copayList.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
                  <div className="min-w-0">
                    <Link href={`${base}/patients/${p.id}`} className="truncate text-sm font-medium hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-xs font-medium text-sky-700 dark:text-sky-400">{formatINR(p.pendingDue)} due</p>
                  </div>
                  <Button
                    size="xs"
                    onClick={() => {
                      setCollectedIds((prev) => ({ ...prev, [p.id]: true }))
                      toast.success(`Collected ${formatINR(p.pendingDue)} from ${p.name}`, {
                        description: "Receipt sent on WhatsApp",
                      })
                    }}
                  >
                    Collect
                  </Button>
                </div>
              ))}
              {copayList.length === 0 && (
                <p className="text-xs text-muted-foreground">All scheduled co-pays collected for today.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Shift Handover Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea
                rows={3}
                value={handoverNote}
                onChange={(e) => setHandoverNote(e.target.value)}
                className="text-xs"
              />
              <Button
                size="xs"
                variant="outline"
                onClick={() => toast.success("Shift handover note saved")}
              >
                Save note
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="size-5 text-primary" />
              QR Self Check-In
            </DialogTitle>
            <DialogDescription>
              Scan patient appointment QR code at reception to auto-assign token and mark Arrived.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/40 p-4 text-center text-xs text-muted-foreground">
            Camera / barcode scanner ready for {branch === "all" ? "All branches" : branchName(branch)}.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQrOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                const next = todays.find((a) => a.status === "Booked" || a.status === "Confirmed")
                if (next) {
                  updateStatus(next.id, "Waiting")
                  toast.success(`QR Check-In: ${patientName(next.patientId)}`, { description: "Moved to Waiting Room" })
                } else {
                  toast.info("All scheduled patients are already checked in")
                }
                setQrOpen(false)
              }}
            >
              Simulate QR Scan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
