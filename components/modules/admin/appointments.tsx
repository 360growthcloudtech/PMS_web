"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PatientIdCell, StatusCell, timeFormatter } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { ScheduleCalendar, type CalendarView, type ResourceMode } from "@/components/schedule-calendar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { addDays, branches, branchName, getRoom, procedureName, staffName, TODAY } from "@/lib/data"
import type { Appointment } from "@/lib/types"

export function AppointmentsModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const [localBranch, setLocalBranch] = useState(branches[0].id)
  const calBranch = branch === "all" ? localBranch : branch
  const [date, setDate] = useState(TODAY)
  const [view, setView] = useState<CalendarView>("day")
  const [resource, setResource] = useState<ResourceMode>("doctor")
  const [selected, setSelected] = useState<Appointment | null>(null)

  const branchAppts = useMemo(() => appointments.filter((a) => a.branchId === calBranch), [appointments, calBranch])
  const listRows = useMemo(
    () => appointments.filter((a) => (branch === "all" || a.branchId === branch) && a.date >= addDays(TODAY, -7) && a.date <= addDays(TODAY, 14)),
    [appointments, branch]
  )

  const columnDefs = useMemo<ColDef<Appointment>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130, sort: "asc", sortIndex: 0 },
      { field: "start", headerName: "Time", valueFormatter: timeFormatter, maxWidth: 110, sort: "asc", sortIndex: 1 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210, getQuickFilterText: (p) => p.value },
      { field: "procedureId", headerName: "Procedure", valueFormatter: (p) => procedureName(p.value), minWidth: 200 },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value) },
      { field: "therapistId", headerName: "Therapist", valueFormatter: (p) => staffName(p.value) },
      { field: "roomId", headerName: "Room", valueFormatter: (p) => getRoom(p.value)?.name ?? "" },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "source", maxWidth: 120 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 130 },
    ],
    [branch]
  )

  return (
    <>
      <PageHeader
        title="Appointments"
        description="Calendar by doctor, therapist or room. Double-booking a room, doctor or therapist is blocked automatically."
        actions={<BookAppointmentDialog branchId={calBranch} defaultDate={date} />}
      />
      <Tabs defaultValue="calendar">
        <div className="flex flex-wrap items-center gap-2">
          <TabsList>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {branch === "all" && (
              <Select value={localBranch} onValueChange={setLocalBranch}>
                <SelectTrigger size="sm" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {branches.filter((b) => b.status === "Active").map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <span className="text-xs text-muted-foreground">Columns by</span>
            <ToggleGroup type="single" variant="outline" size="sm" value={resource} onValueChange={(v) => v && setResource(v as ResourceMode)}>
              <ToggleGroupItem value="doctor">Doctor</ToggleGroupItem>
              <ToggleGroupItem value="therapist">Therapist</ToggleGroupItem>
              <ToggleGroupItem value="room">Room / OT</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
        <TabsContent value="calendar" className="mt-2">
          <ScheduleCalendar
            appointments={branchAppts}
            branchId={calBranch}
            date={date}
            onDateChange={setDate}
            view={view}
            onViewChange={setView}
            resource={resource}
            onSelect={setSelected}
          />
        </TabsContent>
        <TabsContent value="list" className="mt-2">
          <DataGrid
            rowData={listRows}
            columnDefs={columnDefs}
            height={600}
            exportName="appointments"
            searchPlaceholder="Search patient, procedure, doctor…"
            onRowClicked={setSelected}
          />
        </TabsContent>
      </Tabs>
      <AppointmentSheet appointment={selected} onOpenChange={(o) => !o && setSelected(null)} patientHref={(id) => `${base}/patients/${id}`} />
    </>
  )
}
