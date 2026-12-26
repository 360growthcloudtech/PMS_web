"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import type { ColDef, GridOptions } from "ag-grid-community"
import { CalendarCheck, CalendarClock, ClipboardList, Package, ShieldAlert, UserPlus, Users } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PATIENT_GRID, PatientCell, TagsCell } from "@/components/grid-cells"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { usePatients } from "@/components/use-patients"
import { Pane, StatStrip, type Stat } from "@/components/workbench"
import { addDays, isActiveVisit, packages, patientName, prescriptions, procedureName, TODAY } from "@/lib/data"
import { formatDate } from "@/lib/format"
import type { Patient } from "@/lib/types"

/** A patient as this doctor knows them: only visits with this doctor count. */
interface Row extends Patient {
  seen: number
  last: string
  lastFor: string
  next: string
  sessionsLeft: number
}

type Filter = "all" | "recent" | "next" | "new" | "allergy"
const MONTH_AGO = addDays(TODAY, -29)
const FILTERS: Record<Filter, (r: Row) => boolean> = {
  all: () => true,
  recent: (r) => r.last >= MONTH_AGO,
  next: (r) => !!r.next,
  new: (r) => r.registeredOn >= MONTH_AGO,
  allergy: (r) => r.allergies !== "None known",
}

const GRID = PATIENT_GRID as GridOptions<Row>
const COLUMNS: ColDef<Row>[] = [
  { field: "name", headerName: "Patient", cellRenderer: PatientCell, minWidth: 220, getQuickFilterText: (p) => `${p.data?.name} ${p.data?.uhid} ${p.data?.phone}` },
  { headerName: "Age / gender", valueGetter: (p) => `${p.data?.age} · ${p.data?.gender}`, minWidth: 120 },
  { field: "last", headerName: "Last seen", valueFormatter: dateFormatter, minWidth: 120 },
  { field: "lastFor", headerName: "Last treatment", minWidth: 210 },
  { field: "seen", headerName: "Visits", minWidth: 90 },
  { field: "next", headerName: "Next visit", valueFormatter: (p) => (p.value ? formatDate(p.value) : "—"), minWidth: 120 },
  { field: "sessionsLeft", headerName: "Sessions left", valueFormatter: (p) => p.value || "—", minWidth: 120 },
  { field: "allergies", cellClass: (p) => (p.value !== "None known" ? "text-rose-600 dark:text-rose-400 font-medium" : "text-muted-foreground"), minWidth: 140 },
  { field: "tags", cellRenderer: TagsCell, cellDataType: false, minWidth: 190 },
]

/** Everyone the doctor has seen or will see, with their prescriptions and running packages. */
export function DoctorPatientList({ doctorId, base }: { doctorId: string; base: string }) {
  const router = useRouter()
  const { appointments } = useAppointments()
  const patients = usePatients()
  const { records, sessionsUsed } = useClinicRecords()
  const [filter, setFilter] = useState<Filter>("all")

  const running = useMemo(() => withSessionsUsed(packages, sessionsUsed).filter((p) => p.usedSessions < p.totalSessions && p.validTill >= TODAY), [sessionsUsed])
  const rows = useMemo(() => {
    const visits = Map.groupBy(
      appointments.filter((a) => a.doctorId === doctorId && isActiveVisit(a)),
      (a) => a.patientId
    )
    return patients
      .flatMap((p): Row[] => {
        const mine = visits.get(p.id)?.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
        if (!mine) return []
        const done = mine.filter((a) => a.status === "Completed")
        const last = done.at(-1)
        return [
          {
            ...p,
            seen: done.length,
            last: last?.date ?? "",
            lastFor: last ? procedureName(last.procedureId) : "—",
            next: mine.find((a) => a.date >= TODAY && a.status !== "Completed")?.date ?? "",
            sessionsLeft: running.filter((k) => k.patientId === p.id).reduce((n, k) => n + k.totalSessions - k.usedSessions, 0),
          },
        ]
      })
      .sort((a, b) => b.last.localeCompare(a.last))
  }, [appointments, doctorId, patients, running])
  const shown = useMemo(() => rows.filter(FILTERS[filter]), [rows, filter])

  const count = (f: Filter) => rows.filter(FILTERS[f]).length
  const stats: Stat<Filter>[] = [
    { id: "all", label: "All patients", value: count("all"), hint: "Everyone seen or booked", icon: Users, tone: "blue" },
    { id: "recent", label: "Seen in 30 days", value: count("recent"), hint: "At least one finished visit", icon: CalendarCheck, tone: "emerald" },
    { id: "next", label: "Coming up", value: count("next"), hint: "Have a visit booked", icon: CalendarClock, tone: "violet" },
    { id: "new", label: "New", value: count("new"), hint: "Registered in the last 30 days", icon: UserPlus, tone: "sky" },
    { id: "allergy", label: "With allergies", value: count("allergy"), hint: "Check before prescribing", icon: ShieldAlert, tone: "rose" },
  ]

  const written = useMemo(
    () => [...records.flatMap((r) => (r.kind === "prescription" ? [r.prescription] : [])).reverse(), ...prescriptions.toSorted((a, b) => b.date.localeCompare(a.date))].filter((rx) => rx.doctorId === doctorId),
    [records, doctorId]
  )
  const mine = new Set(rows.map((r) => r.id))
  const courses = running.filter((p) => mine.has(p.patientId)).sort((a, b) => a.validTill.localeCompare(b.validTill))

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="min-w-0 xl:col-span-2">
        <DataGrid title={<StatStrip label="Show patients" stats={stats} value={filter} onChange={setFilter} />} rowData={shown} columnDefs={COLUMNS} height={440} gridOptions={GRID} searchPlaceholder="Search name, UHID or phone…" onRowClicked={(p) => router.push(`${base}/patients/${p.id}`)} />
      </div>

      <Pane icon={ClipboardList} tone="teal" title="Prescriptions" note={`${written.length} written, newest first`} className="h-80" bodyClassName="p-2">
        {written.slice(0, 30).map((rx) => (
          <Link key={rx.id} href={`${base}/patients/${rx.patientId}`} className="flex items-start gap-3 rounded-xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block truncate text-sm font-medium">
                {patientName(rx.patientId)} <span className="font-normal text-muted-foreground">· {rx.diagnosis}</span>
              </span>
              <span className="block truncate text-xs text-muted-foreground">{rx.medicines.map((m) => m.name).join(", ")}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{formatDate(rx.date)}</span>
          </Link>
        ))}
        {!written.length && <p className="p-8 text-center text-sm text-muted-foreground">No prescriptions yet.</p>}
      </Pane>

      <Pane icon={Package} tone="amber" title="Packages in progress" note={`${courses.length} running, ending soonest first`} className="h-80" bodyClassName="p-2">
        {courses.map((p) => (
          <Link key={p.id} href={`${base}/patients/${p.patientId}`} className="flex items-center gap-4 rounded-xl px-2 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block truncate text-sm font-medium">{patientName(p.patientId)}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {procedureName(p.procedureId)} · till {formatDate(p.validTill)}
              </span>
            </span>
            <span className="w-28 shrink-0 space-y-1">
              <span className="block text-right text-xs font-medium tabular-nums">
                {p.usedSessions} of {p.totalSessions} done
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${(p.usedSessions / p.totalSessions) * 100}%` }} />
              </span>
            </span>
          </Link>
        ))}
        {!courses.length && <p className="p-8 text-center text-sm text-muted-foreground">No packages running.</p>}
      </Pane>
    </div>
  )
}
