"use client"

import { useEffect, useMemo, useState } from "react"
import dayjs from "dayjs"
import { Checkbox as MantineCheckbox, Select as MantineSelect } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarDays, CalendarPlus, CircleAlert, CircleCheck, DoorOpen, Search, UserRound } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Button } from "@/components/ui/button"
import { usePatients } from "@/components/use-patients"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { branchTeam, categoryColor, categoryOf } from "@/lib/calendar-colors"
import { describeConflicts } from "@/lib/conflicts"
import { addDays, addMinutes } from "@/lib/data/seed"
import { branchName, getPatient, isOffered, NOW_TIME, priceAt, procedures, rooms, staff, staffLeaves, TODAY } from "@/lib/data"
import { formatDate, formatINR, formatTime, initials, weekday } from "@/lib/format"
import { shiftOn, shiftText } from "@/lib/schedule"
import { cn } from "@/lib/utils"
import type { Appointment } from "@/lib/types"

const SLOTS = Array.from({ length: 44 }, (_, i) => addMinutes("09:00", i * 15)).filter((t) => t <= "19:45")

const PERIODS = [
  { label: "Morning", slots: SLOTS.filter((t) => t < "12:00") },
  { label: "Afternoon", slots: SLOTS.filter((t) => t >= "12:00" && t < "17:00") },
  { label: "Evening", slots: SLOTS.filter((t) => t >= "17:00") },
]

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
  initialPatientId = "",
  initialProcedureId = "PR-13",
  walkIn = false,
}: {
  branchId: string
  defaultDate?: string
  /** Pass null when the dialog is opened only through `open`. */
  trigger?: React.ReactNode
  onBooked?: (a: Appointment) => void
  open?: boolean
  onOpenChange?: (o: boolean) => void
  initialSlot?: BookingSlotPrefill | null
  initialPatientId?: string
  initialProcedureId?: string
  /** Patient is already at the clinic: book as an arrived walk-in. */
  walkIn?: boolean
}) {
  const { addAppointment, findConflicts } = useAppointments()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = controlledOnOpenChange ?? setInternalOpen

  const [patientId, setPatientId] = useState<string>(initialPatientId)
  const [procedureId, setProcedureId] = useState(initialProcedureId)
  const [date, setDate] = useState(defaultDate)
  // Null follows the first free time.
  const [pickedStart, setStart] = useState<string | null>(null)
  const [doctorId, setDoctorId] = useState("")
  const [roomId, setRoomId] = useState("")
  const [therapistId, setTherapistId] = useState("")
  const [allowOverlap, setAllowOverlap] = useState(false)
  // null = show the part of the day that holds the selected time.
  const [periodTab, setPeriodTab] = useState<string | null>(null)

  const patients = usePatients()
  const patientSelectData = useMemo(
    () =>
      patients
        .filter((p) => p.branchId === branchId)
        .map((p) => ({ value: p.id, label: `${p.name} · ${p.uhid} · ${p.phone}` })),
    [patients, branchId]
  )

  useEffect(() => {
    if (!open || !initialSlot) return
    setPeriodTab(null)
    if (initialSlot.date) setDate(initialSlot.date)
    if (initialSlot.start) setStart(initialSlot.start)
    if (initialSlot.doctorId) setDoctorId(initialSlot.doctorId)
    if (initialSlot.therapistId) setTherapistId(initialSlot.therapistId)
    setRoomId(initialSlot.roomId ?? "")
    // A slot picked in a room or doctor column needs a procedure that can happen there.
    const type = rooms.find((r) => r.id === initialSlot.roomId)?.type
    const offered = staff.find((s) => s.id === initialSlot.doctorId)?.procedures
    const fits = (p: (typeof procedures)[number]) => isOffered(p, branchId) && (!type || p.roomType === type) && (!offered || offered.includes(p.id))
    setProcedureId((current) => (procedures.find((p) => p.id === current && fits(p)) ?? procedures.find(fits))?.id ?? current)
  }, [open, initialSlot, branchId])

  const proc = procedures.find((p) => p.id === procedureId)!
  const branchDoctors = staff.filter((s) => s.branchId === branchId && s.role === "doctor")
  const capableDoctors = branchDoctors.filter((d) => d.procedures?.includes(procedureId))
  const doctorOptions = capableDoctors.length ? capableDoctors : branchDoctors
  const roomOptions = rooms.filter((r) => r.branchId === branchId && r.type === proc.roomType)
  const therapistOptions = staff.filter((s) => s.branchId === branchId && s.role === "therapist")
  const needsTherapist = proc.roomType !== "Consultation" && proc.roomType !== "OT"

  const effectiveDoctor = doctorOptions.some((d) => d.id === doctorId) ? doctorId : doctorOptions[0]?.id ?? ""
  const effectiveTherapist = needsTherapist ? (therapistOptions.some((t) => t.id === therapistId) ? therapistId : therapistOptions[0]?.id ?? "") : undefined

  const conflictsIn = (room: string, t: string) =>
    findConflicts({ branchId, date, start: t, end: addMinutes(t, proc.duration), roomId: room, doctorId: effectiveDoctor, therapistId: effectiveTherapist })
  const roomFree = (room: string, t: string) => {
    const c = conflictsIn(room, t)
    return !c.room && !c.maintenance
  }
  // The room staff picked, or else the first one free at that time.
  const roomAt = (t: string) => (roomOptions.find((r) => r.id === roomId) ?? roomOptions.find((r) => roomFree(r.id, t)) ?? roomOptions[0])?.id ?? ""
  const conflictsAt = (t: string) => conflictsIn(roomAt(t), t)
  const isFree = (t: string) => !(date === TODAY && t < NOW_TIME) && !Object.values(conflictsAt(t)).some(Boolean)
  const start = pickedStart ?? ((open && SLOTS.find(isFree)) || "15:00")
  const end = addMinutes(start, proc.duration)
  const effectiveRoom = roomAt(start)
  const conflicts = conflictsAt(start)
  const hasConflict = Object.values(conflicts).some(Boolean)
  const period = PERIODS.find((p) => (periodTab ? p.label === periodTab : p.slots.includes(start))) ?? PERIODS[0]
  const periodSlots = open
    ? period.slots.map((t) => ({ time: t, past: date === TODAY && t < NOW_TIME, busy: Object.values(conflictsAt(t)).some(Boolean) }))
    : []
  const doctorColors = new Map(branchTeam(branchId).map((s) => [s.id, s.color]))
  const quickDates = Array.from({ length: 5 }, (_, i) => addDays(date <= addDays(TODAY, 4) ? TODAY : date, i))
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
      status: walkIn ? "Arrived" : "Confirmed",
      type: proc.roomType === "Consultation" ? "Consultation" : "Procedure",
      source: walkIn ? "Walk-in" : "Phone",
      arrivedAt: walkIn ? start : undefined,
    })
    toast.success(`Booked ${patient?.name}`, {
      description: `${hasConflict && allowOverlap ? "Overlapping slot marked · " : ""}WhatsApp confirmation sent to ${patient?.phone}`,
    })
    onBooked?.(appt)
    setPatientId(initialPatientId)
    setRoomId("")
    setStart(null)
    setAllowOverlap(false)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button>
              <CalendarPlus /> New appointment
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
        onOpenAutoFocus={(e) => {
          // Focusing the patient search would drop its list over the form straight away.
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <div className="flex shrink-0 items-center gap-3 border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CalendarPlus className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">{walkIn ? "Walk-in appointment" : "New appointment"}</DialogTitle>
            <DialogDescription className="text-xs">{branchName(branchId)} · availability updates as you choose</DialogDescription>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1.1fr_1fr]">
          <div className="space-y-5 p-5">
            <section>
              <SectionLabel>Patient</SectionLabel>
              {patient ? (
                <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
                  <Initials name={patient.name} className="size-10 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{patient.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {patient.uhid} · {patient.phone}
                    </p>
                    {patient.allergies !== "None known" && <p className="truncate text-xs text-destructive">Allergy: {patient.allergies}</p>}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setPatientId("")}>
                    Change
                  </Button>
                </div>
              ) : (
                <MantineSelect
                  aria-label="Patient"
                  placeholder="Search by name, UHID or mobile…"
                  leftSection={<Search className="size-4" />}
                  rightSection={null}
                  searchable
                  limit={50}
                  nothingFoundMessage="No patient found"
                  value={null}
                  onChange={(v) => setPatientId(v ?? "")}
                  data={patientSelectData}
                  comboboxProps={{ withinPortal: false, shadow: "md" }}
                  renderOption={({ option }) => {
                    const p = getPatient(option.value)
                    return p ? (
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Initials name={p.name} className="size-8 text-xs" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.uhid} · {p.phone}
                          </p>
                        </div>
                      </div>
                    ) : null
                  }}
                />
              )}
            </section>

            <section>
              <SectionLabel>Procedure</SectionLabel>
              <MantineSelect
                aria-label="Procedure"
                searchable
                value={procedureId}
                onChange={(v) => v && setProcedureId(v)}
                leftSection={<Dot color={categoryColor(categoryOf(procedureId))} />}
                data={procedures.filter((p) => isOffered(p, branchId)).map((p) => ({ value: p.id, label: p.name }))}
                comboboxProps={{ withinPortal: false, shadow: "md" }}
                renderOption={({ option }) => {
                  const p = procedures.find((x) => x.id === option.value)!
                  return (
                    <div className="flex w-full items-center gap-2.5">
                      <Dot color={categoryColor(categoryOf(p.id))} />
                      <span className="min-w-0 flex-1 truncate">{p.name}</span>
                      <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {p.duration} min · {formatINR(priceAt(p, branchId))}
                      </span>
                    </div>
                  )
                }}
              />
            </section>

            <section>
              <SectionLabel>Doctor</SectionLabel>
              <div className="grid gap-2" role="group" aria-label="Doctor">
                {doctorOptions.map((d) => {
                  const active = d.id === effectiveDoctor
                  const hours = shiftOn(d, date, staffLeaves)
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDoctorId(d.id)}
                      className={cn("flex items-center gap-2.5 rounded-lg border border-l-4 bg-card px-3 py-2 text-left transition hover:bg-muted/60", active && "bg-primary/8 ring-2 ring-primary")}
                      style={{ borderLeftColor: doctorColors.get(d.id) }}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{d.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{d.speciality}</span>
                        <span className={cn("block truncate text-xs", hours.shift ? "text-muted-foreground" : "text-amber-700 dark:text-amber-300")}>{hours.shift ? shiftText(hours.shift) : `Not working: ${hours.reason.toLowerCase()}`}</span>
                      </span>
                      {active && <CircleCheck className="size-4 shrink-0 text-primary" />}
                    </button>
                  )
                })}
              </div>
            </section>

            <div className={cn("grid gap-3", needsTherapist && "sm:grid-cols-2")}>
              <section>
                <SectionLabel>Room</SectionLabel>
                <MantineSelect
                  aria-label={`Room (${proc.roomType})`}
                  leftSection={<DoorOpen className="size-4" />}
                  value={effectiveRoom}
                  onChange={(v) => v && setRoomId(v)}
                  data={roomOptions.map((r) => ({ value: r.id, label: r.status === "Maintenance" ? `${r.name} · Closed` : roomFree(r.id, start) ? r.name : `${r.name} · Busy` }))}
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: false, shadow: "md" }}
                />
              </section>
              {needsTherapist && (
                <section>
                  <SectionLabel>Therapist</SectionLabel>
                  <MantineSelect
                    aria-label="Therapist"
                    leftSection={<UserRound className="size-4" />}
                    value={effectiveTherapist ?? null}
                    onChange={(v) => v && setTherapistId(v)}
                    data={therapistOptions.map((t) => ({ value: t.id, label: t.name }))}
                    allowDeselect={false}
                    comboboxProps={{ withinPortal: false, shadow: "md" }}
                  />
                </section>
              )}
            </div>
          </div>

          <div className="space-y-5 bg-muted/40 p-5 max-md:border-t md:border-l">
            <section>
              <div className="flex items-center justify-between">
                <SectionLabel>Date</SectionLabel>
                <DatePickerInput
                  aria-label="Pick another date"
                  size="xs"
                  variant="unstyled"
                  leftSection={<CalendarDays className="size-3.5" />}
                  className="mb-1.5"
                  value={dayjs(date).toDate()}
                  minDate={dayjs(TODAY).toDate()}
                  onChange={(d) => d && setDate(dayjs(d).format("YYYY-MM-DD"))}
                  valueFormat="DD MMM YYYY"
                  popoverProps={{ withinPortal: false, position: "bottom-end" }}
                />
              </div>
              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Date">
                {quickDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={d === date}
                    aria-label={formatDate(d)}
                    onClick={() => setDate(d)}
                    className={cn("flex flex-col items-center rounded-lg border bg-card py-1.5 transition hover:bg-muted", d === date && "border-slate-600 bg-slate-600 text-white hover:bg-slate-600")}
                  >
                    <span className="text-[10px] uppercase opacity-80">{d === TODAY ? "Today" : weekday(d)}</span>
                    <span className="text-base leading-tight font-semibold tabular-nums">{Number(d.slice(8))}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <SectionLabel>Start time</SectionLabel>
              <div className="mb-2.5 flex overflow-hidden rounded-md border bg-card" role="group" aria-label="Part of the day">
                {PERIODS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={p === period}
                    onClick={() => setPeriodTab(p.label)}
                    className={cn("flex-1 border-r py-1.5 text-xs! text-muted-foreground last:border-r-0 hover:bg-muted", p === period && "bg-slate-600 text-white hover:bg-slate-600")}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid min-h-43 grid-cols-4 content-start gap-1.5" role="group" aria-label="Start time">
                {periodSlots.map(({ time, past, busy }) => {
                  const active = time === start
                  const note = busy ? "not free" : past ? "already passed" : "free"
                  return (
                    <button
                      key={time}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${formatTime(time)}, ${note}`}
                      title={note[0].toUpperCase() + note.slice(1)}
                      onClick={() => {
                        setStart(time)
                        setPeriodTab(null)
                      }}
                      className={cn(
                        "h-7.5 rounded-md border bg-card text-xs! tabular-nums transition hover:border-primary",
                        past && "text-muted-foreground",
                        busy && "border-dashed bg-transparent text-muted-foreground line-through",
                        active && "border-solid border-primary bg-primary text-primary-foreground no-underline"
                      )}
                    >
                      {formatTime(time)}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm border bg-card" /> Free
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm border border-dashed border-muted-foreground" /> Not free
                </span>
              </p>
            </section>

            <div aria-live="polite">
              {hasConflict ? (
                <div className="space-y-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-xs">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <CircleAlert className="size-4 text-amber-600" /> This time is not free
                  </p>
                  <ul className="list-disc space-y-0.5 pl-6">
                    {describeConflicts(conflicts, { doctorId: effectiveDoctor, therapistId: effectiveTherapist }).map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <MantineCheckbox size="xs" color="yellow.8" checked={allowOverlap} onChange={(e) => setAllowOverlap(e.currentTarget.checked)} label="Book this time anyway" />
                </div>
              ) : (
                <p className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-500/10 p-3 text-xs">
                  <CircleCheck className="size-4 shrink-0 text-emerald-600" />
                  Room, doctor{needsTherapist ? " and therapist" : ""} are free at this time
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t bg-card px-5 py-3">
          <div className="min-w-0">
            <p className="truncate font-semibold tabular-nums">
              {weekday(date)}, {formatDate(date)} · {formatTime(start)} – {formatTime(end)}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {proc.name} · {proc.duration} min · {formatINR(priceAt(proc, branchId))}
            </p>
          </div>
          <div className="flex gap-2 max-sm:w-full max-sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!patientId || (hasConflict && !allowOverlap)} onClick={book}>
              {!patientId ? "Select a patient" : hasConflict && allowOverlap ? "Confirm overlap & send WhatsApp" : "Confirm & send WhatsApp"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{children}</p>
}

function Dot({ color }: { color: string }) {
  return <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
}

function Initials({ name, className }: { name: string; className?: string }) {
  return <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-medium text-primary", className)}>{initials(name)}</span>
}
