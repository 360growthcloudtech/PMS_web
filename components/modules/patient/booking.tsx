"use client"

// Online booking flow modelled on marketplace-style booking UX: compare doctors
// on one screen, pick a day from a strip, then a slot grouped by time of day.
import { useState } from "react"
import { CalendarCheck, Clock, IndianRupee, MapPin, Moon, Package, Sun, Sunrise, ThumbsUp } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addDays, branches, CURRENT_USERS, firstBranchId, getBranch, isOffered, NOW_TIME, patientPackages, priceAt, procedures, staff, TODAY } from "@/lib/data"
import { addMinutes } from "@/lib/data/seed"
import { formatDate, formatINR, formatTime, initials, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import { categoriesOf } from "@/lib/categories"
import type { Staff } from "@/lib/types"

const PATIENT_ID = CURRENT_USERS.patient.id
const SLOT_TIMES = Array.from({ length: 37 }, (_, i) => addMinutes("10:00", i * 15)).filter((t) => t <= "18:45")
const PERIODS = [
  { label: "Morning", icon: Sunrise, test: (t: string) => t < "12:00" },
  { label: "Afternoon", icon: Sun, test: (t: string) => t >= "12:00" && t < "17:00" },
  { label: "Evening", icon: Moon, test: (t: string) => t >= "17:00" },
]

/** Stable, deterministic "social proof" numbers for the demo doctors. */
const recommendPct = (d: Staff) => Math.min(99, Math.round(d.rating * 20 - 1))
const storyCount = (d: Staff) => 40 + ((Number(d.id.slice(3)) * 37) % 260)

function dayLabel(date: string) {
  if (date === TODAY) return "Today"
  if (date === addDays(TODAY, 1)) return "Tomorrow"
  return `${weekday(date)}, ${formatDate(date).split(" ").slice(0, 2).join(" ")}`
}

export function BookingFlow() {
  const { addAppointment, findConflicts } = useAppointments()
  const [branchId, setBranchId] = useState(firstBranchId)
  const [category, setCategory] = useState("All")
  const [procedureId, setProcedureId] = useState("PR-09")
  const [doctorId, setDoctorId] = useState("")
  const [date, setDate] = useState(TODAY)
  const [slot, setSlot] = useState("")

  const proc = procedures.find((p) => p.id === procedureId)!
  const branch = getBranch(branchId)!
  const procOptions = procedures.filter((p) => isOffered(p, branchId) && (category === "All" || p.category === category))
  const branchDoctors = staff.filter((s) => s.branchId === branchId && s.role === "doctor")
  const capable = branchDoctors.filter((d) => d.procedures?.includes(procedureId))
  const doctorList = capable.length ? capable : branchDoctors
  const doctor = doctorList.find((d) => d.id === doctorId) ?? doctorList[0]
  const pkg = patientPackages(PATIENT_ID).find((p) => p.procedureId === procedureId && p.usedSessions < p.totalSessions)

  const freeSlots = (docId: string, day: string) =>
    SLOT_TIMES.filter(
      (t) => {
        if (day === TODAY && t <= NOW_TIME) return false
        const conflicts = findConflicts({ branchId, date: day, start: t, end: addMinutes(t, proc.duration), roomId: "", doctorId: docId })
        return !conflicts.doctor && !conflicts.block && !conflicts.offDuty
      }
    )
  const nextAvailable = (docId: string) => {
    for (let i = 0; i < 7; i++) {
      const day = addDays(TODAY, i)
      const first = freeSlots(docId, day)[0]
      if (first) return { day, time: first }
    }
    return null
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(TODAY, i))
  const slots = doctor ? freeSlots(doctor.id, date) : []

  const pickProcedure = (id: string) => {
    setProcedureId(id)
    setDoctorId("")
    setSlot("")
  }

  const book = () => {
    if (!doctor || !slot) return
    addAppointment({
      patientId: PATIENT_ID,
      doctorId: doctor.id,
      procedureId,
      branchId,
      roomId: "",
      date,
      start: slot,
      end: addMinutes(slot, proc.duration),
      status: "Booked",
      type: proc.roomType === "Consultation" ? "Consultation" : "Procedure",
      source: "Online",
    })
    toast.success("Appointment booked", {
      description: `${proc.name} with ${doctor.name} · ${dayLabel(date)}, ${formatTime(slot)} — confirmation sent on WhatsApp`,
    })
    setSlot("")
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {["All", ...categoriesOf(procedures).filter((c) => procedures.some((p) => p.active && p.category === c))].map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCategory(c)
                  const first = procedures.find((p) => p.active && (c === "All" || p.category === c))
                  if (first && c !== "All") pickProcedure(first.id)
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition",
                  category === c ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50 hover:bg-primary/5"
                )}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select value={procedureId} onValueChange={pickProcedure}>
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {procOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} · {p.duration} min
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={branchId}
              onValueChange={(v) => {
                setBranchId(v)
                if (!isOffered(proc, v)) setProcedureId(procedures.find((p) => isOffered(p, v))?.id ?? procedureId)
                setDoctorId("")
                setSlot("")
              }}
            >
              <SelectTrigger className="h-11 w-full">
                <span className="flex items-center gap-2">
                  <MapPin className="text-muted-foreground" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                {branches
                  .filter((b) => b.status === "Active")
                  .map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}, {b.city}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_440px]">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
              {doctorList.length} {doctorList.length === 1 ? "doctor" : "doctors"}
            </span> available for {proc.name} in {branch.name}
          </p>
          {doctorList.map((d) => {
            const next = nextAvailable(d.id)
            const selected = d.id === doctor?.id
            return (
              <Card key={d.id} className={cn("transition", selected && "ring-2 ring-primary")}>
                <CardContent className="flex flex-wrap gap-5">
                  <Avatar className="size-20 rounded-2xl">
                    <AvatarFallback className="rounded-2xl bg-primary/10 text-xl text-primary">{initials(d.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-56 flex-1 space-y-1.5">
                    <p className="text-lg font-semibold text-primary">{d.name}</p>
                    <p className="text-sm text-muted-foreground">{d.speciality}</p>
                    <p className="text-sm text-muted-foreground">{d.experience} years experience overall</p>
                    <p className="text-sm">
                      <span className="font-medium">{branch.name}, {branch.city}</span>
                      <span className="text-muted-foreground"> · {d.qualification}</span>
                    </p>
                    <p className="flex items-center gap-1 text-sm">
                      <IndianRupee className="size-3.5 text-muted-foreground" />
                      <span className="font-medium">{formatINR(proc.roomType === "Consultation" ? d.fee ?? priceAt(proc, branchId) : priceAt(proc, branchId))}</span>
                      <span className="text-muted-foreground">{proc.roomType === "Consultation" ? "consultation fee at clinic" : `for ${proc.name}`}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                        <ThumbsUp className="size-3" /> {recommendPct(d)}%
                      </span>
                      <span className="text-xs text-muted-foreground underline-offset-2 hover:underline">{storyCount(d)} patient stories</span>
                    </div>
                  </div>
                  <div className="flex min-w-44 flex-col items-start justify-between gap-3 sm:items-end">
                    {next ? (
                      <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        <CalendarCheck className="size-4" />
                        {next.day === TODAY ? "Available today" : `Next: ${dayLabel(next.day)}`}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">No slots this week</span>
                    )}
                    {next && <span className="text-xs text-muted-foreground">from {formatTime(next.time)}</span>}
                    <Button
                      variant={selected ? "default" : "outline"}
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setDoctorId(d.id)
                        setSlot("")
                        if (next) setDate(next.day)
                      }}
                    >
                      {selected ? "Selected" : "Book clinic visit"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {doctor && (
          <Card className="h-fit xl:sticky xl:top-20">
            <CardContent className="space-y-5">
              <div className="flex items-center gap-3 border-b pb-4">
                <Avatar size="lg">
                  <AvatarFallback className="bg-primary/10 text-primary">{initials(doctor.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{doctor.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {proc.name} · {proc.duration} min
                  </p>
                </div>
              </div>

              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {days.map((d) => {
                  const n = freeSlots(doctor.id, d).length
                  return (
                    <button
                      key={d}
                      disabled={!n}
                      onClick={() => {
                        setDate(d)
                        setSlot("")
                      }}
                      className={cn(
                        "min-w-28 shrink-0 rounded-lg border-b-4 px-3 py-2 text-center transition disabled:opacity-50",
                        date === d ? "border-b-primary bg-primary/5" : "border-b-transparent hover:bg-muted"
                      )}
                    >
                      <p className="text-sm font-semibold">{dayLabel(d)}</p>
                      <p className={cn("text-xs", n ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>
                        {n ? `${n} slots available` : "No slots"}
                      </p>
                    </button>
                  )
                })}
              </div>

              {PERIODS.map((period) => {
                const list = slots.filter(period.test)
                if (!list.length) return null
                return (
                  <div key={period.label} className="space-y-2">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <period.icon className="size-4 text-amber-500" /> {period.label}
                      <span className="text-xs font-normal text-muted-foreground">{list.length} slots</span>
                    </p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {list.map((t) => (
                        <button
                          key={t}
                          onClick={() => setSlot(t)}
                          className={cn(
                            "rounded-md border px-2 py-1.5 text-xs font-medium transition",
                            slot === t ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 text-primary hover:bg-primary/5"
                          )}
                        >
                          {formatTime(t)}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {!slots.length && <p className="py-6 text-center text-sm text-muted-foreground">No slots left on this day. Try another day.</p>}

              <div className="space-y-3 rounded-xl bg-muted/50 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="size-4" /> {slot ? `${dayLabel(date)}, ${formatTime(slot)}` : "Pick a time slot"}
                  </span>
                  <span className="font-semibold">{pkg ? "Package" : formatINR(priceAt(proc, branchId))}</span>
                </div>
                {pkg && (
                  <Badge variant="secondary" className="gap-1">
                    <Package className="size-3" /> Uses 1 session · {pkg.totalSessions - pkg.usedSessions} left in your package
                  </Badge>
                )}
                <Button size="lg" className="w-full" disabled={!slot} onClick={book}>
                  <CalendarCheck /> Confirm booking
                </Button>
                <p className="text-center text-xs text-muted-foreground">Pay at the clinic · free cancellation up to 4 hours before</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
