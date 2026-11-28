"use client"

import { useMemo } from "react"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { LiveBoard } from "@/components/live-board"
import { PageHeader } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { branchName, inBranch, NOW_TIME, patientName, rooms, TODAY } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatTime } from "@/lib/format"

export function LiveStatusModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments } = useAppointments()

  const roomStatus = useMemo(() => {
    const now = toMinutes(NOW_TIME)
    return inBranch(rooms, branch).map((r) => {
      const current = appointments.find(
        (a) => a.roomId === r.id && a.date === TODAY && a.status === "In Session" && toMinutes(a.start) <= now && toMinutes(a.end) > now
      )
      const next = appointments
        .filter((a) => a.roomId === r.id && a.date === TODAY && toMinutes(a.start) > now && !["Cancelled", "No Show"].includes(a.status))
        .sort((a, b) => a.start.localeCompare(b.start))[0]
      return { room: r, current, next }
    })
  }, [appointments, branch])

  return (
    <>
      <PageHeader
        title="Live status"
        description={`Who has arrived, who is waiting, who is in session and who has finished — ${branch === "all" ? "all branches" : branchName(branch)}, as of ${formatTime(NOW_TIME)}.`}
      />
      <LiveBoard branchId={branch === "all" ? undefined : branch} patientHref={(id) => `${base}/patients/${id}`} />
      <Card>
        <CardHeader>
          <CardTitle>Rooms right now</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
          {roomStatus.map(({ room, current, next }) => (
            <div key={room.id} className="space-y-1.5 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium">{room.name}</p>
                <StatusBadge status={current ? "Occupied" : room.status === "Maintenance" ? "Maintenance" : "Available"} />
              </div>
              {branch === "all" && <p className="text-[11px] text-muted-foreground">{branchName(room.branchId)}</p>}
              <p className="truncate text-xs text-muted-foreground">
                {current ? `${patientName(current.patientId)} until ${formatTime(current.end)}` : "Free"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Next: {next ? `${formatTime(next.start)} · ${patientName(next.patientId)}` : "—"}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">Tip: click a patient card to move them to the next stage.</p>
    </>
  )
}
