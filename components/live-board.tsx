"use client"

import { useMemo, useState } from "react"
import { Clock, DoorOpen } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getPatient, getRoom, NOW_TIME, procedureName, staffName, TODAY } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatTime, initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment, AppointmentStatus } from "@/lib/types"

const COLUMNS: { status: AppointmentStatus[]; title: string; tone: string; dot: string }[] = [
  { status: ["Booked", "Confirmed"], title: "Expected", tone: "border-t-slate-400", dot: "bg-slate-400" },
  { status: ["Arrived"], title: "Arrived", tone: "border-t-indigo-500", dot: "bg-indigo-500" },
  { status: ["Waiting"], title: "Waiting", tone: "border-t-amber-500", dot: "bg-amber-500" },
  { status: ["In Session"], title: "In session", tone: "border-t-violet-500", dot: "bg-violet-500" },
  { status: ["Completed"], title: "Finished", tone: "border-t-emerald-500", dot: "bg-emerald-500" },
]

function minutesSince(time?: string) {
  if (!time) return 0
  return Math.max(0, toMinutes(NOW_TIME) - toMinutes(time))
}

function PatientCard({ a, onClick }: { a: Appointment; onClick: () => void }) {
  const p = getPatient(a.patientId)
  const wait = a.status === "Waiting" || a.status === "Arrived" ? minutesSince(a.arrivedAt) : 0
  const sessionLeft = a.status === "In Session" ? toMinutes(a.end) - toMinutes(NOW_TIME) : 0
  return (
    <button onClick={onClick} className="w-full space-y-2 rounded-lg border bg-card p-3 text-left shadow-xs transition hover:shadow-md">
      <div className="flex items-center gap-2">
        <Avatar size="sm">
          <AvatarFallback className="bg-primary/10 text-[10px] text-primary">{initials(p?.name ?? "?")}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{p?.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{procedureName(a.procedureId)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-mono font-medium text-foreground">{formatTime(a.start)}</span>
        <span>{staffName(a.therapistId ?? a.doctorId)}</span>
        <span className="flex items-center gap-1">
          <DoorOpen className="size-3" />
          {getRoom(a.roomId)?.name}
        </span>
        {wait > 0 && (
          <span className={cn("flex items-center gap-1 font-medium", wait > 20 ? "text-rose-600" : "text-amber-600")}>
            <Clock className="size-3" /> waiting {wait}m
          </span>
        )}
        {sessionLeft > 0 && <span className="font-medium text-violet-600">{sessionLeft}m left</span>}
      </div>
    </button>
  )
}

export function LiveBoard({
  branchId,
  doctorId,
  patientHref,
}: {
  branchId?: string
  doctorId?: string
  patientHref?: (id: string) => string
}) {
  const { appointments } = useAppointments()
  const [selected, setSelected] = useState<Appointment | null>(null)
  const today = useMemo(
    () =>
      appointments
        .filter((a) => a.date === TODAY && (!branchId || a.branchId === branchId) && (!doctorId || a.doctorId === doctorId))
        .sort((a, b) => a.start.localeCompare(b.start)),
    [appointments, branchId, doctorId]
  )
  const sel = selected ? appointments.find((a) => a.id === selected.id) ?? null : null

  return (
    <>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
        {COLUMNS.map((col) => {
          const items = today.filter((a) => col.status.includes(a.status))
          return (
            <div key={col.title} className={cn("flex min-h-64 flex-col rounded-xl border border-t-4 bg-muted/30", col.tone)}>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span className={cn("size-2 rounded-full", col.dot)} />
                  {col.title}
                </span>
                <span className="rounded-full bg-background px-2 text-xs font-medium tabular-nums">{items.length}</span>
              </div>
              <div className="flex max-h-[62vh] flex-col gap-2 overflow-y-auto px-2 pb-2">
                {items.map((a) => (
                  <PatientCard key={a.id} a={a} onClick={() => setSelected(a)} />
                ))}
                {!items.length && <p className="px-2 py-6 text-center text-xs text-muted-foreground">No patients</p>}
              </div>
            </div>
          )
        })}
      </div>
      <AppointmentSheet appointment={sel} onOpenChange={(o) => !o && setSelected(null)} patientHref={patientHref} />
    </>
  )
}
