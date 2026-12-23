"use client"

import { useMemo, useState } from "react"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { BookAppointmentDialog, type BookingSlotPrefill } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { ScheduleCalendar, type CalendarView } from "@/components/schedule-calendar"
import { branches, NOW_TIME, TODAY } from "@/lib/data"
import type { Appointment } from "@/lib/types"

export function AppointmentsModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  // The calendar shows one branch at a time, chosen in the site header.
  const calBranch = branch === "all" ? branches[0].id : branch
  const [date, setDate] = useState(TODAY)
  const [view, setView] = useState<CalendarView>("week")
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [bookOpen, setBookOpen] = useState(false)
  const [walkIn, setWalkIn] = useState(false)
  const [slotPrefill, setSlotPrefill] = useState<BookingSlotPrefill | null>(null)

  const branchAppts = useMemo(() => appointments.filter((a) => a.branchId === calBranch), [appointments, calBranch])

  const openBooking = (slot: BookingSlotPrefill, isWalkIn: boolean) => {
    setSlotPrefill(slot)
    setWalkIn(isWalkIn)
    setBookOpen(true)
  }

  return (
    <>
      <h1 className="sr-only">Appointments calendar</h1>
      <ScheduleCalendar
        appointments={branchAppts}
        branchId={calBranch}
        date={date}
        onDateChange={setDate}
        view={view}
        onViewChange={setView}
        onEdit={setSelected}
        canMove
        billingHref={`${base}/billing`}
        onWalkIn={() => openBooking({ date: TODAY, start: NOW_TIME }, true)}
        onSlotClick={(slot) => openBooking(slot, false)}
      />
      <BookAppointmentDialog
        branchId={calBranch}
        defaultDate={date}
        trigger={null}
        open={bookOpen}
        onOpenChange={(o) => {
          setBookOpen(o)
          if (!o) setSlotPrefill(null)
        }}
        initialSlot={slotPrefill}
        walkIn={walkIn}
      />
      <AppointmentSheet appointment={selected} onOpenChange={(o) => !o && setSelected(null)} patientHref={(id) => `${base}/patients/${id}`} />
    </>
  )
}
