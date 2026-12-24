"use client"

import { useState } from "react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { getProcedure, getRoom, getStaff, NOW_TIME, patientName, staffName, TODAY } from "@/lib/data"
import { addMinutes, toMinutes } from "@/lib/data/seed"
import { describeConflicts } from "@/lib/conflicts"
import { formatDate, formatTime, weekday } from "@/lib/format"
import type { Appointment } from "@/lib/types"

export interface MoveTarget {
  date: string
  start: string
  doctorId?: string
  therapistId?: string
  roomId?: string
}

type Placement = Pick<Appointment, "date" | "start" | "end" | "doctorId" | "therapistId" | "roomId">

export const isMovable = (a: Appointment) => ["Booked", "Confirmed", "Arrived", "Waiting"].includes(a.status)

function placementFor(a: Appointment, to: MoveTarget): Placement {
  return {
    date: to.date,
    start: to.start,
    end: addMinutes(to.start, toMinutes(a.end) - toMinutes(a.start)),
    doctorId: to.doctorId ?? a.doctorId,
    therapistId: to.therapistId ?? a.therapistId,
    roomId: to.roomId ?? a.roomId,
  }
}

/** Why an appointment cannot go to `to` at all, or undefined when it can. */
export function moveProblem(a: Appointment, to: MoveTarget) {
  const proc = getProcedure(a.procedureId)
  if (to.date < TODAY || (to.date === TODAY && to.start < NOW_TIME)) return "This time has already passed"
  if (to.date !== a.date && !["Booked", "Confirmed"].includes(a.status)) return "The patient has already arrived"
  if (to.therapistId && !a.therapistId) return "This procedure has no therapist"
  if (to.doctorId && to.doctorId !== a.doctorId && !getStaff(to.doctorId)?.procedures?.includes(a.procedureId)) return "Doctor does not do this procedure"
  if (to.roomId && to.roomId !== a.roomId && getRoom(to.roomId)?.type !== proc?.roomType) return `Needs a ${proc?.roomType} room`
}

/** Moves appointments, asking first when the new time overlaps something. Render `dialog` once. */
export function useMoveAppointment() {
  const { moveAppointment, findConflicts } = useAppointments()
  const [pending, setPending] = useState<{ a: Appointment; next: Placement; conflicts: string[] } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const apply = (a: Appointment, next: Placement) => {
    const { date, start, end, doctorId, therapistId, roomId } = a
    moveAppointment(a.id, next)
    const changes = [
      `${weekday(next.date)}, ${formatDate(next.date)} at ${formatTime(next.start)}`,
      next.doctorId !== doctorId && staffName(next.doctorId),
      next.therapistId !== therapistId && staffName(next.therapistId),
      next.roomId !== roomId && getRoom(next.roomId)?.name,
    ].filter(Boolean)
    toast.success(`${patientName(a.patientId)} moved`, {
      description: changes.join(" · "),
      duration: 8000,
      action: { label: "Undo", onClick: () => moveAppointment(a.id, { date, start, end, doctorId, therapistId, roomId }) },
    })
  }

  const move = (a: Appointment, to: MoveTarget) => {
    const next = placementFor(a, to)
    if ((Object.keys(next) as (keyof Placement)[]).every((k) => next[k] === a[k])) return
    const problem = moveProblem(a, to)
    if (problem) {
      toast.error("Appointment not moved", { description: problem })
      return
    }
    const conflicts = describeConflicts(findConflicts({ ...next, branchId: a.branchId, id: a.id }), next)
    if (!conflicts.length) {
      apply(a, next)
      return
    }
    setPending({ a, next, conflicts })
    setConfirmOpen(true)
  }

  const dialog = (
    <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
      {pending && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>This time is not free</DialogTitle>
            <DialogDescription>
              Moving {patientName(pending.a.patientId)} to {weekday(pending.next.date)}, {formatDate(pending.next.date)}, {formatTime(pending.next.start)} – {formatTime(pending.next.end)}
            </DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 rounded-lg border border-amber-500/50 bg-amber-500/10 py-3 pr-3 pl-7 text-sm">
            {pending.conflicts.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Keep original time
            </Button>
            <Button
              onClick={() => {
                apply(pending.a, pending.next)
                setConfirmOpen(false)
              }}
            >
              Move anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )

  return { move, dialog }
}
