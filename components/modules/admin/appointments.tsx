"use client"

import { useMemo, useState } from "react"
import { Select as MantineSelect } from "@mantine/core"
import type { ColDef } from "ag-grid-community"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { BookAppointmentDialog, type BookingSlotPrefill } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { dateFormatter, PatientIdCell, StatusCell, timeFormatter } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { ScheduleCalendar, type CalendarView, type ResourceMode } from "@/components/schedule-calendar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { addDays, branches, branchName, getRoom, procedureName, staffName, TODAY } from "@/lib/data"
import type { Appointment } from "@/lib/types"

export function AppointmentsModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const [localBranch, setLocalBranch] = useState(branches[0].id)
  const calBranch = branch === "all" ? localBranch : branch
  const [date, setDate] = useState(TODAY)
  const [activeTab, setActiveTab] = useState<"calendar" | "list">("calendar")
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    from: addDays(TODAY, -7),
    to: addDays(TODAY, 14),
  })
  const [view, setView] = useState<CalendarView>("day")
  const [resource, setResource] = useState<ResourceMode>("both")
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [bookOpen, setBookOpen] = useState(false)
  const [slotPrefill, setSlotPrefill] = useState<BookingSlotPrefill | null>(null)

  const branchAppts = useMemo(
    () => appointments.filter((a) => a.branchId === calBranch && a.date >= dateRange.from && a.date <= dateRange.to),
    [appointments, calBranch, dateRange]
  )
  const listRows = useMemo(
    () => appointments.filter((a) => (branch === "all" || a.branchId === branch) && a.date >= dateRange.from && a.date <= dateRange.to),
    [appointments, branch, dateRange]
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
        description="Single calendar for Doctors & Therapists, colour-coded by category or status. Hover any event for details or click an empty slot to book."
        actions={
          <BookAppointmentDialog
            branchId={calBranch}
            defaultDate={date}
            open={bookOpen}
            onOpenChange={(o) => {
              setBookOpen(o)
              if (!o) setSlotPrefill(null)
            }}
            initialSlot={slotPrefill}
          />
        }
      />
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "calendar" | "list")} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="calendar">Calendar</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "list" && (
              <DateRangeFilter
                value={dateRange}
                onChange={(next) => {
                  setDateRange(next)
                  if (date < next.from || date > next.to) {
                    setDate(TODAY >= next.from && TODAY <= next.to ? TODAY : next.from)
                  }
                }}
              />
            )}
            {branch === "all" && activeTab === "calendar" && (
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
            {activeTab === "calendar" && (
              <MantineSelect
                size="xs"
                aria-label="Show resources"
                value={resource}
                onChange={(v) => v && setResource(v as ResourceMode)}
                data={[
                  { value: "both", label: "Doctors & Therapists" },
                  { value: "doctor", label: "Doctors only" },
                  { value: "therapist", label: "Therapists only" },
                  { value: "room", label: "Rooms & OT" },
                ]}
                allowDeselect={false}
                className="w-44"
              />
            )}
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
            onSlotClick={(slot) => {
              setSlotPrefill(slot)
              setBookOpen(true)
            }}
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
