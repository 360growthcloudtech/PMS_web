"use client"

import { useState } from "react"
import { CalendarPlus, Check, ChevronsUpDown, CircleAlert, CircleCheck } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addMinutes } from "@/lib/data/seed"
import { getPatient, patients, patientName, procedures, rooms, staff, staffName, TODAY } from "@/lib/data"
import { formatINR, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment } from "@/lib/types"

const SLOTS = Array.from({ length: 37 }, (_, i) => addMinutes("10:00", i * 15)).filter((t) => t <= "19:00")

export function BookAppointmentDialog({
  branchId,
  defaultDate = TODAY,
  trigger,
  onBooked,
}: {
  branchId: string
  defaultDate?: string
  trigger?: React.ReactNode
  onBooked?: (a: Appointment) => void
}) {
  const { addAppointment, findConflicts } = useAppointments()
  const [open, setOpen] = useState(false)
  const [patientOpen, setPatientOpen] = useState(false)
  const [patientId, setPatientId] = useState<string>("")
  const [procedureId, setProcedureId] = useState("PR-13")
  const [date, setDate] = useState(defaultDate)
  const [start, setStart] = useState("15:00")
  const [doctorId, setDoctorId] = useState("")
  const [roomId, setRoomId] = useState("")
  const [therapistId, setTherapistId] = useState("")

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
    toast.success(`Booked ${patient?.name}`, { description: `WhatsApp confirmation sent to ${patient?.phone}` })
    onBooked?.(appt)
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
          <div className="space-y-2 sm:col-span-2">
            <Label>Patient</Label>
            <Popover open={patientOpen} onOpenChange={setPatientOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                  {patientId ? `${patientName(patientId)} · ${patient?.uhid}` : "Search by name, UHID or mobile…"}
                  <ChevronsUpDown className="opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search patients…" />
                  <CommandList>
                    <CommandEmpty>No patient found.</CommandEmpty>
                    <CommandGroup>
                      {patients
                        .filter((p) => p.branchId === branchId)
                        .slice(0, 80)
                        .map((p) => (
                          <CommandItem
                            key={p.id}
                            value={`${p.name} ${p.uhid} ${p.phone}`}
                            onSelect={() => {
                              setPatientId(p.id)
                              setPatientOpen(false)
                            }}
                          >
                            <Check className={cn(patientId === p.id ? "opacity-100" : "opacity-0")} />
                            {p.name}
                            <span className="ml-auto font-mono text-xs text-muted-foreground">{p.phone}</span>
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Procedure</Label>
            <Select value={procedureId} onValueChange={setProcedureId}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {procedures
                  .filter((p) => p.active)
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} · {p.duration} min · {formatINR(p.price)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="appt-date">Date</Label>
            <Input id="appt-date" type="date" value={date} min={TODAY} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Start time</Label>
            <Select value={start} onValueChange={setStart}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SLOTS.map((t) => (
                  <SelectItem key={t} value={t}>
                    {formatTime(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Doctor</Label>
            <Select value={effectiveDoctor} onValueChange={setDoctorId}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {doctorOptions.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Room ({proc.roomType})</Label>
            <Select value={effectiveRoom} onValueChange={setRoomId}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roomOptions.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {needsTherapist && (
            <div className="space-y-2 sm:col-span-2">
              <Label>Therapist</Label>
              <Select value={effectiveTherapist} onValueChange={setTherapistId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {therapistOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} · {t.speciality}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="sm:col-span-2">
            {hasConflict ? (
              <Alert variant="destructive">
                <CircleAlert />
                <AlertTitle>Slot not available</AlertTitle>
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
          <Button disabled={!patientId || hasConflict} onClick={book}>
            Confirm &amp; send WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
