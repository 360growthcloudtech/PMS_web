"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, CalendarDays, CircleCheck, Clock, IndianRupee, PenLine, Users } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import {
  consents,
  CURRENT_USERS,
  getPatient,
  getRoom,
  invoices,
  NOW_TIME,
  patientNotes,
  procedureName,
  TODAY,
} from "@/lib/data"
import { useClinicRecords, withSavedConsents } from "@/components/use-clinic-records"
import { formatDate, formatINR, formatTime, initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment } from "@/lib/types"

const DOCTOR_ID = CURRENT_USERS.doctor.id

export function DoctorToday() {
  const { appointments } = useAppointments()
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [note, setNote] = useState("")

  const today = useMemo(
    () => appointments.filter((a) => a.doctorId === DOCTOR_ID && a.date === TODAY).sort((a, b) => a.start.localeCompare(b.start)),
    [appointments]
  )
  const current = today.find((a) => a.status === "In Session")
  const nextUp = today.filter((a) => ["Waiting", "Arrived", "Confirmed", "Booked"].includes(a.status) && a.start >= NOW_TIME)[0]
  const revenue = invoices.filter((i) => i.doctorId === DOCTOR_ID && i.date === TODAY).reduce((s, i) => s + i.paid, 0)
  const pendingConsents = withSavedConsents(consents, useClinicRecords().consents).filter(
    (c) => c.status === "Pending" && today.some((a) => a.patientId === c.patientId && a.procedureId === c.procedureId)
  )
  const sel = selected ? appointments.find((a) => a.id === selected.id) ?? null : null
  const currentPatient = current ? getPatient(current.patientId) : undefined
  const lastNote = current ? patientNotes(current.patientId)[0] : undefined

  return (
    <>
      <PageHeader
        title={`Good afternoon, ${CURRENT_USERS.doctor.name}`}
        description={`${formatDate(TODAY)} · Bandra West · ${today.length} patients on your list`}
        actions={
          <Button asChild>
            <Link href="/doctor/queue">
              Open live queue <ArrowRight />
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Patients today" value={today.length} icon={Users} />
        <StatCard label="Seen" value={today.filter((a) => a.status === "Completed").length} icon={CircleCheck} tone="success" />
        <StatCard label="Waiting now" value={today.filter((a) => a.status === "Waiting" || a.status === "Arrived").length} icon={Clock} tone="warning" />
        <StatCard label="Billed today" value={formatINR(revenue)} icon={IndianRupee} tone="info" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s schedule</CardTitle>
            <CardDescription>Click a patient to check in, start or complete the session</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/doctor/schedule">
                  <CalendarDays /> Week view
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ol className="relative space-y-1 border-l pl-5">
              {today.map((a) => {
                const p = getPatient(a.patientId)
                const past = a.status === "Completed" || a.status === "No Show"
                return (
                  <li key={a.id} className="relative">
                    <span
                      className={cn(
                        "absolute top-4 -left-[25px] size-2.5 rounded-full border-2 border-background",
                        a.status === "In Session" ? "bg-violet-500" : past ? "bg-muted-foreground/40" : "bg-primary"
                      )}
                    />
                    <button
                      onClick={() => setSelected(a)}
                      className={cn("flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-muted/60", past && "opacity-60", a.status === "In Session" && "bg-violet-500/5")}
                    >
                      <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">{formatTime(a.start)}</span>
                      <Avatar size="sm">
                        <AvatarFallback className="bg-primary/10 text-[10px] text-primary">{initials(p?.name ?? "")}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p?.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {procedureName(a.procedureId)} · {getRoom(a.roomId)?.name} · {a.type}
                        </p>
                      </div>
                      {p && p.allergies !== "None known" && <Badge variant="destructive">Allergy</Badge>}
                      <StatusBadge status={a.status} />
                    </button>
                  </li>
                )
              })}
            </ol>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className={cn(current && "border-violet-500/40")}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-violet-500 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-violet-500" />
                </span>
                Now seeing
              </CardTitle>
              {current && (
                <CardAction>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/doctor/patients/${current.patientId}`}>Open chart</Link>
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {current && currentPatient ? (
                <>
                  <div>
                    <p className="text-lg font-semibold">{currentPatient.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {currentPatient.gender}, {currentPatient.age} · {procedureName(current.procedureId)} · until {formatTime(current.end)}
                    </p>
                  </div>
                  {lastNote && (
                    <div className="rounded-lg bg-muted/50 p-3 text-xs">
                      <p className="mb-1 font-medium">Last note · {formatDate(lastNote.date)}</p>
                      <p className="text-muted-foreground">{lastNote.text}</p>
                    </div>
                  )}
                  <Textarea rows={4} placeholder="Quick consultation note…" value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button
                    className="w-full"
                    disabled={!note.trim()}
                    onClick={() => {
                      setNote("")
                      toast.success("Note saved", { description: `Added to ${currentPatient.name}'s history` })
                    }}
                  >
                    <PenLine /> Save note
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No patient in session.</p>
              )}
            </CardContent>
          </Card>

          {nextUp && (
            <Card>
              <CardHeader>
                <CardTitle>Up next · {formatTime(nextUp.start)}</CardTitle>
                <CardDescription>
                  {getPatient(nextUp.patientId)?.name} · {procedureName(nextUp.procedureId)}
                </CardDescription>
                <CardAction>
                  <StatusBadge status={nextUp.status} />
                </CardAction>
              </CardHeader>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Consents pending today</CardTitle>
              <CardDescription>Must be signed before the procedure starts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {pendingConsents.length ? (
                pendingConsents.map((c) => (
                  <Link key={c.id} href={`/doctor/patients/${c.patientId}`} className="flex items-center justify-between rounded-lg border p-2.5 text-sm hover:bg-muted/50">
                    <span>
                      <span className="font-medium">{getPatient(c.patientId)?.name}</span>
                      <span className="block text-xs text-muted-foreground">{procedureName(c.procedureId)}</span>
                    </span>
                    <StatusBadge status="Pending" />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">All consents for today are signed.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <AppointmentSheet appointment={sel} onOpenChange={(o) => !o && setSelected(null)} patientHref={(id) => `/doctor/patients/${id}`} />
    </>
  )
}
