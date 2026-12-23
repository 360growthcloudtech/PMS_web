"use client"

import { useState } from "react"
import Link from "next/link"
import { Copy, House, IdCard, Mail, MapPin, Pencil, Phone, X } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { getPatient, getProcedure, getRoom, staffName } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatDate, formatINR, formatTime, initials } from "@/lib/format"
import type { Appointment } from "@/lib/types"

const CLOSED = ["Completed", "Cancelled", "No Show"]

/** Patient card shown beside a clicked appointment, anchored to `anchor`. */
export function AppointmentPopover({
  appointment,
  anchor,
  overlapping,
  onClose,
  onEdit,
  billingHref,
}: {
  appointment: Appointment | undefined
  anchor: HTMLElement | null
  overlapping: boolean
  onClose: () => void
  onEdit: (a: Appointment) => void
  billingHref?: string
}) {
  return (
    <Popover open={!!appointment && !!anchor} onOpenChange={(o) => !o && onClose()}>
      {anchor && <PopoverAnchor virtualRef={{ current: anchor }} />}
      <PopoverContent
        side="right"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Appointment details"
        className="max-h-(--radix-popover-content-available-height) w-80 gap-0 overflow-y-auto p-0 shadow-xl"
      >
        {appointment && (
          <Details key={appointment.id} a={appointment} overlapping={overlapping} onClose={onClose} onEdit={onEdit} billingHref={billingHref} />
        )}
      </PopoverContent>
    </Popover>
  )
}

function Details({
  a,
  overlapping,
  onClose,
  onEdit,
  billingHref,
}: {
  a: Appointment
  overlapping: boolean
  onClose: () => void
  onEdit: (a: Appointment) => void
  billingHref?: string
}) {
  const { updateStatus } = useAppointments()
  const [showBalance, setShowBalance] = useState(false)
  const patient = getPatient(a.patientId)
  const proc = getProcedure(a.procedureId)
  if (!patient) return null

  const copy = async () => {
    const text = `${patient.name} (${patient.uhid})\n${proc?.name}\n${formatDate(a.date)}, ${formatTime(a.start)} – ${formatTime(a.end)}\n${staffName(a.doctorId)}`
    try {
      await navigator.clipboard.writeText(text)
      toast.success("Appointment details copied")
    } catch {
      toast.error("Could not copy the details")
    }
  }

  return (
    <>
      <div className="flex justify-end gap-1 px-3 pt-3 text-muted-foreground">
        <Button variant="ghost" size="icon-sm" aria-label="Copy details" onClick={copy}>
          <Copy />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="View or update appointment"
          onClick={() => {
            onClose()
            onEdit(a)
          }}
        >
          <Pencil />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>

      <div className="flex gap-3 px-4">
        <div className="flex size-13 shrink-0 items-center justify-center rounded-full border text-base font-medium text-primary">{initials(patient.name)}</div>
        <div className="min-w-0 space-y-0.5">
          <p className="text-base leading-tight font-semibold">{patient.name}</p>
          <p className="text-muted-foreground">
            {patient.gender}, {patient.age}
          </p>
          {showBalance ? (
            <p className="font-medium">{patient.pendingDue > 0 ? `${formatINR(patient.pendingDue)} due` : "No balance due"}</p>
          ) : (
            <button className="text-info hover:underline" onClick={() => setShowBalance(true)}>
              Show Balance
            </button>
          )}
        </div>
      </div>

      <dl className="space-y-2 px-4 py-4 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
        {[
          { label: "Phone", icon: Phone, value: patient.phone },
          { label: "Email", icon: Mail, value: patient.email },
          { label: "UHID", icon: IdCard, value: patient.uhid },
          { label: "Room", icon: MapPin, value: getRoom(a.roomId)?.name },
        ].map(({ label, icon: Icon, value }) => (
          <div key={label} className="flex items-center gap-2.5">
            <dt>
              <Icon />
              <span className="sr-only">{label}</span>
            </dt>
            <dd className="truncate">{value || "Not available"}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-start gap-2.5 border-y px-4 py-3">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-info text-white">
          <House className="size-3" />
        </span>
        <div className="min-w-0 flex-1 text-[13px] leading-relaxed">
          <p className="font-semibold">In-Clinic {a.type}</p>
          <p>
            with <b className="font-semibold">{staffName(a.doctorId)}</b> at <b className="font-semibold">{formatTime(a.start)}</b> for {toMinutes(a.end) - toMinutes(a.start)} mins
          </p>
          {a.therapistId && <p className="text-muted-foreground">Therapist: {staffName(a.therapistId)}</p>}
        </div>
        {CLOSED.includes(a.status) || a.status === "In Session" ? (
          <StatusBadge status={a.status} />
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              updateStatus(a.id, "No Show")
              toast.success(`${patient.name} marked as no show`)
            }}
          >
            No Show
          </Button>
        )}
      </div>

      <div className="space-y-1 px-4 py-3">
        <p className="font-semibold">Procedure</p>
        <p className="text-muted-foreground">{proc?.name}</p>
        {patient.allergies !== "None known" && <p className="text-destructive">Allergy: {patient.allergies}</p>}
        {overlapping && <p className="font-medium text-amber-700 dark:text-amber-300">Overlaps another booking for the same doctor, therapist or room</p>}
      </div>

      {billingHref && (
        <div className="flex justify-end px-4 pb-4">
          <Button asChild className="bg-amber-400 text-amber-950 hover:bg-amber-500">
            <Link href={billingHref}>Collect Payment</Link>
          </Button>
        </div>
      )}
    </>
  )
}
