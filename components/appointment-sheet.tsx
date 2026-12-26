"use client"

import Link from "next/link"
import { CalendarClock, DoorOpen, MessageCircle, Stethoscope, UserRound } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { branchName, getPatient, getProcedure, getRoom, patientPackages, priceAt, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR, formatTime } from "@/lib/format"
import type { Appointment, AppointmentStatus } from "@/lib/types"

const NEXT_STEPS: Partial<Record<AppointmentStatus, { label: string; to: AppointmentStatus }[]>> = {
  Booked: [{ label: "Confirm", to: "Confirmed" }, { label: "Mark arrived", to: "Arrived" }],
  Confirmed: [{ label: "Mark arrived", to: "Arrived" }],
  Arrived: [{ label: "Move to waiting", to: "Waiting" }, { label: "Start session", to: "In Session" }],
  Waiting: [{ label: "Start session", to: "In Session" }],
  "In Session": [{ label: "Complete", to: "Completed" }],
}

export function AppointmentSheet({
  appointment,
  onOpenChange,
  patientHref,
}: {
  appointment: Appointment | null
  onOpenChange: (open: boolean) => void
  patientHref?: (patientId: string) => string
}) {
  const { updateStatus } = useAppointments()
  const a = appointment
  const patient = a ? getPatient(a.patientId) : undefined
  const proc = a ? getProcedure(a.procedureId) : undefined
  const pkg = a ? patientPackages(a.patientId).find((p) => p.procedureId === a.procedureId) : undefined

  const change = (to: AppointmentStatus) => {
    if (!a) return
    updateStatus(a.id, to)
    const extra =
      to === "Completed" && pkg
        ? `1 session deducted from "${pkg.name}" — ${pkg.totalSessions - pkg.usedSessions - 1} left`
        : to === "Completed"
          ? "Invoice ready for billing · review request scheduled"
          : to === "Cancelled"
            ? "Cancellation sent on WhatsApp"
            : undefined
    toast.success(`${patient?.name}: ${to}`, { description: extra })
    onOpenChange(false)
  }

  return (
    <Sheet open={!!a} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md">
        {a && patient && proc && (
          <>
            <SheetHeader>
              <SheetTitle>{patient.name}</SheetTitle>
              <SheetDescription>
                {patient.uhid} · {patient.phone}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4">
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                <span className="text-xs text-muted-foreground">
                  {a.type} · booked via {a.source}
                </span>
              </div>
              <div className="space-y-3 rounded-lg border p-3 text-sm">
                <div className="flex items-center gap-2">
                  <CalendarClock className="size-4 text-muted-foreground" />
                  {formatDate(a.date)} · {formatTime(a.start)} – {formatTime(a.end)}
                </div>
                <div className="flex items-center gap-2">
                  <Stethoscope className="size-4 text-muted-foreground" />
                  {proc.name} · {staffName(a.doctorId)}
                </div>
                {a.therapistId && (
                  <div className="flex items-center gap-2">
                    <UserRound className="size-4 text-muted-foreground" />
                    Therapist: {staffName(a.therapistId)}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <DoorOpen className="size-4 text-muted-foreground" />
                  {getRoom(a.roomId)?.name} · {branchName(a.branchId)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="font-semibold">{formatINR(priceAt(proc, a.branchId))}</p>
                </div>
                <div className="rounded-lg bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">Package</p>
                  <p className="font-semibold">{pkg ? `${pkg.totalSessions - pkg.usedSessions} sessions left` : "—"}</p>
                </div>
              </div>
              {patient.allergies !== "None known" && (
                <p className="rounded-lg bg-rose-500/10 p-2 text-xs text-rose-700 dark:text-rose-300">Allergy: {patient.allergies}</p>
              )}
              <Separator />
              <div className="flex flex-wrap gap-2">
                {(NEXT_STEPS[a.status] ?? []).map((s) => (
                  <Button key={s.to} size="sm" onClick={() => change(s.to)}>
                    {s.label}
                  </Button>
                ))}
                {!["Completed", "Cancelled", "No Show"].includes(a.status) && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => toast.success("Reminder sent on WhatsApp")}>
                      <MessageCircle /> Remind
                    </Button>
                    {a.date <= TODAY && (a.status === "Booked" || a.status === "Confirmed") && (
                      <Button size="sm" variant="outline" onClick={() => change("No Show")}>
                        Did not come
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="text-destructive" onClick={() => change("Cancelled")}>
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>
            <SheetFooter>
              {patientHref && (
                <Button variant="outline" asChild>
                  <Link href={patientHref(a.patientId)}>Open patient chart</Link>
                </Button>
              )}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
