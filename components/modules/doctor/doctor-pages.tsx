"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { CalendarOff, ClipboardList, IndianRupee, Save, Star, Stethoscope, Users } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { DonutChart, SimpleBarChart } from "@/components/charts"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PATIENT_GRID, PatientCell, PatientIdCell, ProgressCell, TagsCell } from "@/components/grid-cells"
import { LiveBoard } from "@/components/live-board"
import { DoctorProfileCard } from "@/components/modules/admin/staff"
import { PageHeader, StatCard } from "@/components/page-header"
import { ScheduleCalendar, type CalendarView } from "@/components/schedule-calendar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  addDays,
  appointments as allAppointments,
  CURRENT_USERS,
  doctorTargetsByBucket,
  feedback,
  getPatient,
  getStaff,
  invoices,
  patientName,
  prescriptions,
  procedureName,
  procedures,
  TODAY,
} from "@/lib/data"
import { formatINR, formatINRCompact, formatPercent } from "@/lib/format"
import type { Appointment, Patient, Prescription } from "@/lib/types"

const DOCTOR_ID = CURRENT_USERS.doctor.id
const BRANCH_ID = CURRENT_USERS.doctor.branchId as string

export function DoctorQueue() {
  return (
    <>
      <PageHeader title="Patient queue" description="Your patients today — arrived, waiting, in session and finished. Click a card to move it forward." />
      <LiveBoard doctorId={DOCTOR_ID} patientHref={(id) => `/doctor/patients/${id}`} />
    </>
  )
}

export function DoctorSchedule() {
  const { appointments } = useAppointments()
  const [date, setDate] = useState(TODAY)
  const [view, setView] = useState<CalendarView>("week")
  const [selected, setSelected] = useState<Appointment | null>(null)
  const mine = useMemo(() => appointments.filter((a) => a.doctorId === DOCTOR_ID), [appointments])
  return (
    <>
      <PageHeader
        title="My schedule"
        description="Day, week and month views of your appointments."
        actions={
          <Button variant="outline" onClick={() => toast.success("Leave request sent to branch manager")}>
            <CalendarOff /> Block time / leave
          </Button>
        }
      />
      <ScheduleCalendar
        appointments={mine}
        branchId={BRANCH_ID}
        date={date}
        onDateChange={setDate}
        view={view}
        onViewChange={setView}
        doctorId={DOCTOR_ID}
        onEdit={setSelected}
      />
      <AppointmentSheet appointment={selected} onOpenChange={(o) => !o && setSelected(null)} patientHref={(id) => `/doctor/patients/${id}`} />
    </>
  )
}

export function DoctorPatients() {
  const router = useRouter()
  const rows = useMemo(() => {
    const ids = new Set(allAppointments.filter((a) => a.doctorId === DOCTOR_ID).map((a) => a.patientId))
    return [...ids].map((id) => getPatient(id)!).sort((a, b) => b.lastVisit.localeCompare(a.lastVisit))
  }, [])
  const cols = useMemo<ColDef<Patient>[]>(
    () => [
      { field: "name", headerName: "Patient", cellRenderer: PatientCell, minWidth: 240, pinned: "left" },
      { field: "gender", maxWidth: 110 },
      { field: "age", maxWidth: 90 },
      { field: "phone", minWidth: 150 },
      { field: "lastVisit", headerName: "Last visit", valueFormatter: dateFormatter },
      { field: "visits", maxWidth: 100 },
      { field: "allergies", cellClass: (p) => (p.value !== "None known" ? "text-rose-600 font-medium" : "text-muted-foreground") },
      { field: "tags", cellRenderer: TagsCell, cellDataType: false, minWidth: 250 },
    ],
    []
  )
  return (
    <>
      <PageHeader title="My patients" description="Everyone you have seen or are scheduled to see. Open a chart to add notes, prescriptions, photos and consents." />
      <DataGrid rowData={rows} columnDefs={cols} height={620} gridOptions={PATIENT_GRID} searchPlaceholder="Search your patients…" onRowClicked={(p) => router.push(`/doctor/patients/${p.id}`)} />
    </>
  )
}

export function DoctorPrescriptions() {
  const router = useRouter()
  const rows = useMemo(() => prescriptions.filter((p) => p.doctorId === DOCTOR_ID).sort((a, b) => b.date.localeCompare(a.date)), [])
  const cols = useMemo<ColDef<Prescription>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210, getQuickFilterText: (p) => patientName(p.value) },
      { field: "diagnosis", minWidth: 220 },
      { headerName: "Medicines", valueGetter: (p) => p.data?.medicines.map((m) => m.name).join(", "), minWidth: 320 },
      { field: "advice", minWidth: 240 },
    ],
    []
  )
  const templates = ["Acne – Grade II", "Androgenetic alopecia (male)", "Melasma maintenance", "Post-laser care", "Telogen effluvium"]
  return (
    <>
      <PageHeader title="Prescriptions" description="Prescriptions you have issued. They appear instantly in the patient portal." />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Saved templates:</span>
        {templates.map((t) => (
          <Badge key={t} variant="outline" className="cursor-pointer" onClick={() => toast.info(`Template "${t}" — open a patient chart to apply`)}>
            <ClipboardList className="size-3" /> {t}
          </Badge>
        ))}
      </div>
      <DataGrid rowData={rows} columnDefs={cols} height={600} exportName="my-prescriptions" searchPlaceholder="Search diagnosis, medicine…" onRowClicked={(p) => router.push(`/doctor/patients/${p.patientId}`)} />
    </>
  )
}

export function DoctorPerformance() {
  const from = addDays(TODAY, -29)
  const mine = invoices.filter((i) => i.doctorId === DOCTOR_ID && i.date >= from)
  const appts = allAppointments.filter((a) => a.doctorId === DOCTOR_ID && a.date >= from && a.date < TODAY)
  const ratings = feedback.filter((f) => f.doctorId === DOCTOR_ID)
  const avg = ratings.length ? ratings.reduce((s, f) => s + f.rating, 0) / ratings.length : 0

  const weekly = Array.from({ length: 6 }, (_, w) => {
    const start = addDays(TODAY, -(6 - w) * 7 + 1)
    const end = addDays(start, 6)
    const inv = invoices.filter((i) => i.doctorId === DOCTOR_ID && i.date >= start && i.date <= end)
    return { week: `W${w + 1}`, revenue: inv.reduce((s, i) => s + i.paid, 0), visits: inv.length }
  })
  const byProc = Object.entries(
    appts
      .filter((a) => a.status === "Completed")
      .reduce<Record<string, number>>((acc, a) => ({ ...acc, [procedureName(a.procedureId)]: (acc[procedureName(a.procedureId)] ?? 0) + 1 }), {})
  )
    .map(([procedure, count]) => ({ procedure, count }))
    .sort((a, b) => b.count - a.count)

  const bucketTargets = useMemo(() => doctorTargetsByBucket(DOCTOR_ID, from), [from])
  const bucketCols = useMemo<ColDef<(typeof bucketTargets)[number]>[]>(
    () => [
      { field: "bucket", headerName: "Market bucket", minWidth: 220, pinned: "left" },
      { field: "target", valueFormatter: inrFormatter },
      { field: "achieved", valueFormatter: inrFormatter },
      { field: "variance", valueFormatter: inrFormatter, cellClass: (p) => (p.value < 0 ? "text-rose-600" : "text-emerald-600") },
      { field: "pct", headerName: "Achievement", cellRenderer: ProgressCell, minWidth: 180, sort: "desc" },
    ],
    []
  )

  return (
    <>
      <PageHeader title="Performance" description="Your last 30 days." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatINRCompact(mine.reduce((s, i) => s + i.paid, 0))} icon={IndianRupee} tone="success" />
        <StatCard label="Patients seen" value={appts.filter((a) => a.status === "Completed").length} icon={Users} />
        <StatCard label="No-show rate" value={formatPercent(appts.filter((a) => a.status === "No Show").length / Math.max(1, appts.length), 1)} icon={Stethoscope} tone="warning" />
        <StatCard label="Patient rating" value={avg.toFixed(2)} icon={Star} tone="info" hint={`${ratings.length} reviews`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Weekly revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleBarChart data={weekly} xKey="week" bars={[{ key: "revenue", label: "Revenue" }]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Procedures performed</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={byProc} nameKey="procedure" valueKey="count" centerLabel="Completed" centerValue={String(byProc.reduce((s, p) => s + p.count, 0))} valueFormatter={(v) => `${v} visits`} />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Dermatologist View — Target vs Achievement by Market Bucket</CardTitle>
              <CardDescription>Role-based access: showing only your personal targets &amp; achievements across the 10 market buckets</CardDescription>
            </div>
            <Badge variant="secondary">Role-based access: Dermatologist</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <SimpleBarChart
            data={bucketTargets}
            xKey="bucket"
            className="h-72 w-full"
            bars={[
              { key: "target", label: "Target", color: "var(--chart-3)" },
              { key: "achieved", label: "Achieved", color: "var(--chart-1)" },
            ]}
          />
          <DataGrid rowData={bucketTargets} columnDefs={bucketCols} autoHeight exportName="doctor-market-bucket-targets" hideSearch />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recent patient reviews</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {ratings.slice(0, 6).map((f) => (
            <div key={f.id} className="rounded-lg border p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-medium">{patientName(f.patientId)}</span>
                <span className="text-amber-500">{"★".repeat(f.rating)}</span>
              </div>
              <p className="text-muted-foreground">{f.comment}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  )
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function DoctorProfile() {
  const doctor = getStaff(DOCTOR_ID)!
  const [days, setDays] = useState<Record<string, boolean>>(Object.fromEntries(DAYS.map((d) => [d, d !== "Sun"])))
  return (
    <>
      <PageHeader
        title="Profile & timings"
        description="What patients see when booking online, and when you can be booked."
        actions={
          <Button onClick={() => toast.success("Profile updated")}>
            <Save /> Save changes
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <DoctorProfileCard d={doctor} />
        <Card>
          <CardHeader>
            <CardTitle>Weekly availability</CardTitle>
            <CardDescription>Consultation slots are generated from these timings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {DAYS.map((d) => (
              <div key={d} className="flex flex-wrap items-center gap-3 rounded-lg border p-2.5">
                <Switch checked={days[d]} onCheckedChange={(v) => setDays({ ...days, [d]: v })} />
                <span className="w-10 text-sm font-medium">{d}</span>
                {days[d] ? (
                  <>
                    <Input type="time" defaultValue="10:00" className="h-8 w-32" />
                    <span className="text-muted-foreground">to</span>
                    <Input type="time" defaultValue="18:00" className="h-8 w-32" />
                    <span className="text-xs text-muted-foreground">Lunch 13:30–14:15</span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">Not available</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Procedures offered & fees</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {procedures
            .filter((p) => p.active)
            .map((p) => (
              <Label key={p.id} className="flex items-center gap-3 rounded-lg border p-3 font-normal">
                <Checkbox defaultChecked={doctor.procedures?.includes(p.id)} />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{p.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.category} · {p.duration} min
                  </span>
                </span>
                <span className="text-sm tabular-nums">{formatINR(p.price)}</span>
              </Label>
            ))}
        </CardContent>
      </Card>
    </>
  )
}

