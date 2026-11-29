"use client"

import { useEffect, useMemo, useState } from "react"
import dayjs from "dayjs"
import { Checkbox as MantineCheckbox, Select as MantineSelect } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarPlus, CircleAlert, CircleCheck } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { addMinutes } from "@/lib/data/seed"
import { getPatient, patients, patientName, procedures, rooms, staff, staffName, TODAY } from "@/lib/data"
import { formatINR, formatTime } from "@/lib/format"
import type { Appointment } from "@/lib/types"

const SLOTS = Array.from({ length: 44 }, (_, i) => addMinutes("09:00", i * 15)).filter((t) => t <= "19:45")

export interface BookingSlotPrefill {
  date?: string
  start?: string
  doctorId?: string
  therapistId?: string
  roomId?: string
}

export function BookAppointmentDialog({
  branchId,
  defaultDate = TODAY,
  trigger,
  onBooked,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  initialSlot,
}: {
  branchId: string
  defaultDate?: string
  trigger?: React.ReactNode
  onBooked?: (a: Appointment) => void
  open?: boolean
  onOpenChange?: (o: boolean) => void
  initialSlot?: BookingSlotPrefill | null
}) {
  const { addAppointment, findConflicts } = useAppointments()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = controlledOnOpenChange ?? setInternalOpen

  const [patientId, setPatientId] = useState<string>("")
  const [procedureId, setProcedureId] = useState("PR-13")
  const [date, setDate] = useState(defaultDate)
  const [start, setStart] = useState("15:00")
  const [doctorId, setDoctorId] = useState("")
  const [roomId, setRoomId] = useState("")
  const [therapistId, setTherapistId] = useState("")
  const [allowOverlap, setAllowOverlap] = useState(false)

  const patientSelectData = useMemo(
    () =>
      patients
        .filter((p) => p.branchId === branchId)
        .slice(0, 120)
        .map((p) => ({ value: p.id, label: `${p.name} · ${p.uhid} · ${p.phone}` })),
    [branchId]
  )

  useEffect(() => {
    if (!open || !initialSlot) return
    if (initialSlot.date) setDate(initialSlot.date)
    if (initialSlot.start) setStart(initialSlot.start)
    if (initialSlot.doctorId) setDoctorId(initialSlot.doctorId)
    if (initialSlot.therapistId) setTherapistId(initialSlot.therapistId)
    if (initialSlot.roomId) setRoomId(initialSlot.roomId)
  }, [open, initialSlot])

  const proc = procedures.find((p) => p.id === procedureId)!
  const end = addMinutes(start, proc.duration)
  const branchDoctors = staff.filter((s) => s.branchId === branchId && s.role === "doctor")
  const capableDoctors = branchDoctors.filter((d) => d.procedures?.includes(procedureId))
  const doctorOptions = capableDoctors.length ? capableDoctors : branchDoctors
  const roomOptions = rooms.filter((r) => r.branchId === branchId && r.type === proc.roomType)
  const therapistOptions = staff.filter((s) => s.branchId === branchId && s.role === "therapist")
  const needsTherapist = proc.roomType !== "Consultation" && proc.roomType !== "OT"

  const effectiveDoctor = doctorOptions.some((d) => d.id === doctorId) ? doctorId : doctorOptions[0]?.id ?? ""
  const effectiveRoom = roomOptions.some((r) => r.id === roomId) ? roomId : roomOptions[0]?.id ?? ""
  const effectiveTherapist = needsTherapist ? (therapistId || therapistOptions[0]?.id || "") : undefined

  const conflicts = findConflicts({ date, start, end, roomId: effectiveRoom, doctorId: effectiveDoctor, therapistId: effectiveTherapist })
  const hasConflict = !!(conflicts.room || conflicts.doctor || conflicts.therapist)
  const patient = getPatient(patientId)

  const book = () => {
    const appt = addAppointment({
      patientId,
      doctorId: effectiveDoctor,
      therapistId: effectiveTherapist,
      procedureId,
      branchId,
      roomId: effectiveRoom,
      date,
      start,
      end,
      status: "Confirmed",
      type: proc.roomType === "Consultation" ? "Consultation" : "Procedure",
      source: "Phone",
    })
    toast.success(`Booked ${patient?.name}`, {
      description: `${hasConflict && allowOverlap ? "Overlapping slot marked · " : ""}WhatsApp confirmation sent to ${patient?.phone}`,
    })
    onBooked?.(appt)
    setAllowOverlap(false)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <CalendarPlus /> New appointment
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New appointment</DialogTitle>
          <DialogDescription>Room, doctor and therapist availability are checked as you choose.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <MantineSelect
              label="Patient"
              placeholder="Search by name, UHID or mobile…"
              searchable
              clearable
              value={patientId || null}
              onChange={(v) => setPatientId(v ?? "")}
              data={patientSelectData}
              comboboxProps={{ withinPortal: false }}
            />
          </div>
          <div className="sm:col-span-2">
            <MantineSelect
              label="Procedure"
              searchable
              value={procedureId}
              onChange={(v) => v && setProcedureId(v)}
              data={procedures.filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.name} · ${p.duration} min · ${formatINR(p.price)}` }))}
              comboboxProps={{ withinPortal: false }}
            />
          </div>
          <DatePickerInput
            label="Date"
            value={dayjs(date).toDate()}
            minDate={dayjs(TODAY).toDate()}
            onChange={(d) => d && setDate(dayjs(d).format("YYYY-MM-DD"))}
            valueFormat="DD MMM YYYY"
            popoverProps={{ withinPortal: false }}
          />
          <MantineSelect
            label="Start time"
            searchable
            value={start}
            onChange={(v) => v && setStart(v)}
            data={SLOTS.map((t) => ({ value: t, label: formatTime(t) }))}
            comboboxProps={{ withinPortal: false }}
          />
          <MantineSelect
            label="Doctor"
            searchable
            value={effectiveDoctor}
            onChange={(v) => v && setDoctorId(v)}
            data={doctorOptions.map((d) => ({ value: d.id, label: d.name }))}
            comboboxProps={{ withinPortal: false }}
          />
          <MantineSelect
            label={`Room (${proc.roomType})`}
            value={effectiveRoom}
            onChange={(v) => v && setRoomId(v)}
            data={roomOptions.map((r) => ({ value: r.id, label: r.name }))}
            comboboxProps={{ withinPortal: false }}
          />
          {needsTherapist && (
            <div className="sm:col-span-2">
              <MantineSelect
                label="Therapist"
                searchable
                value={effectiveTherapist ?? null}
                onChange={(v) => v && setTherapistId(v)}
                data={therapistOptions.map((t) => ({ value: t.id, label: `${t.name} · ${t.speciality}` }))}
                comboboxProps={{ withinPortal: false }}
              />
            </div>
          )}
          <div className="sm:col-span-2 space-y-2">
            {hasConflict ? (
              <>
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertTitle>Time slot overlap detected</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc pl-4">
                      {conflicts.room && (
                        <li>
                          Room is booked {formatTime(conflicts.room.start)}–{formatTime(conflicts.room.end)} for {patientName(conflicts.room.patientId)}
                        </li>
                      )}
                      {conflicts.doctor && (
                        <li>
                          {staffName(effectiveDoctor)} is busy {formatTime(conflicts.doctor.start)}–{formatTime(conflicts.doctor.end)}
                        </li>
                      )}
                      {conflicts.therapist && (
                        <li>
                          {staffName(effectiveTherapist)} is busy {formatTime(conflicts.therapist.start)}–{formatTime(conflicts.therapist.end)}
                        </li>
                      )}
                    </ul>
                  </AlertDescription>
                </Alert>
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2">
                  <MantineCheckbox
                    size="xs"
                    color="amber"
                    checked={allowOverlap}
                    onChange={(e) => setAllowOverlap(e.currentTarget.checked)}
                    label="Allow overlapping appointment in this time slot (will be clearly marked as OVERLAP on the calendar)"
                  />
                </div>
              </>
            ) : (
              <Alert>
                <CircleCheck className="text-emerald-600" />
                <AlertTitle>Available</AlertTitle>
                <AlertDescription>
                  {formatTime(start)} – {formatTime(end)} · room, doctor{needsTherapist ? " and therapist" : ""} are free.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!patientId || (hasConflict && !allowOverlap)} onClick={book}>
            {hasConflict && allowOverlap ? "Confirm overlap & send WhatsApp" : "Confirm & send WhatsApp"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
