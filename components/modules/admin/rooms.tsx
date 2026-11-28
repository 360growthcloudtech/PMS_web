"use client"

import { useMemo, useState } from "react"
import { DoorOpen, Wrench } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { addDays, branchName, inBranch, NOW_TIME, patientName, procedureName, rooms, TODAY } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatPercent, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const DAY_START = toMinutes("09:00")
const DAY_END = toMinutes("20:00")
const SPAN = DAY_END - DAY_START

export function RoomsModule() {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const [date, setDate] = useState(TODAY)

  const data = useMemo(
    () =>
      inBranch(rooms, branch).map((room) => {
        const bookings = appointments
          .filter((a) => a.roomId === room.id && a.date === date && !["Cancelled", "No Show"].includes(a.status))
          .sort((a, b) => a.start.localeCompare(b.start))
        const minutes = bookings.reduce((s, a) => s + toMinutes(a.end) - toMinutes(a.start), 0)
        return { room, bookings, utilisation: minutes / SPAN }
      }),
    [appointments, branch, date]
  )

  const avg = data.length ? data.reduce((s, d) => s + d.utilisation, 0) / data.length : 0
  const now = toMinutes(NOW_TIME)

  return (
    <>
      <PageHeader
        title="Rooms & OT"
        description="Availability of consultation rooms, procedure rooms, laser suites and OT. Overlapping bookings are rejected."
        actions={<Input type="date" value={date} min={addDays(TODAY, -45)} onChange={(e) => setDate(e.target.value)} className="w-40" />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rooms" value={data.length} icon={DoorOpen} />
        <StatCard label="Average utilisation" value={formatPercent(avg)} tone="info" icon={DoorOpen} />
        <StatCard
          label="Occupied now"
          value={data.filter((d) => date === TODAY && d.bookings.some((a) => toMinutes(a.start) <= now && toMinutes(a.end) > now)).length}
          tone="success"
          icon={DoorOpen}
        />
        <StatCard label="Under maintenance" value={data.filter((d) => d.room.status === "Maintenance").length} tone="warning" icon={Wrench} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.map(({ room, bookings, utilisation }) => (
          <Card key={room.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {room.name}
                <span className="text-xs font-normal text-muted-foreground">{room.type}</span>
              </CardTitle>
              <CardDescription>
                {branch === "all" && `${branchName(room.branchId)} · `}
                {room.equipment}
              </CardDescription>
              <CardAction>
                <StatusBadge status={room.status === "Maintenance" ? "Maintenance" : utilisation > 0.75 ? "Occupied" : "Available"} />
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative h-9 overflow-hidden rounded-md border bg-muted/40">
                {bookings.map((a) => (
                  <div
                    key={a.id}
                    title={`${formatTime(a.start)}–${formatTime(a.end)} · ${patientName(a.patientId)} · ${procedureName(a.procedureId)}`}
                    className={cn(
                      "absolute inset-y-1 rounded-sm",
                      a.status === "Completed" ? "bg-primary/40" : a.status === "In Session" ? "bg-violet-500" : "bg-primary"
                    )}
                    style={{ left: `${((toMinutes(a.start) - DAY_START) / SPAN) * 100}%`, width: `${((toMinutes(a.end) - toMinutes(a.start)) / SPAN) * 100}%` }}
                  />
                ))}
                {date === TODAY && (
                  <div className="absolute inset-y-0 w-0.5 bg-rose-500" style={{ left: `${((now - DAY_START) / SPAN) * 100}%` }} />
                )}
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground">
                {["9 AM", "12 PM", "3 PM", "6 PM", "8 PM"].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{bookings.length} bookings</span>
                <span className="font-medium">{formatPercent(utilisation)} utilised</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}
