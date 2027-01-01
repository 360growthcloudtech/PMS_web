"use client"

import { useState } from "react"
import { Select } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import dayjs from "dayjs"
import { CalendarOff } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { api } from "@/lib/api/client"
import type { StaffMember } from "@/lib/api/clinic"
import { change, leaveList } from "@/lib/clinic-data"
import { formatDate } from "@/lib/format"
import { dayText, type StaffLeave } from "@/lib/leave"

const LEAVE_REASONS = ["On leave", "Sick leave", "Holiday", "Training", "Conference"]

/** Marks someone away. `start` is the person and the day that were clicked in the calendar. */
export function LeaveDialog({ people, leaves, start, onClose }: { people: StaffMember[]; leaves: StaffLeave[]; start?: { staffId: string; day: string }; onClose: () => void }) {
  const today = dayText(new Date())
  const [staffId, setStaffId] = useState<string | null>(start?.staffId ?? null)
  const [range, setRange] = useState<[string | null, string | null]>([start?.day ?? null, start?.day ?? null])
  const [reason, setReason] = useState(LEAVE_REASONS[0])
  const from = range[0]
  const to = range[1] ?? from
  const person = people.find((p) => p.id === staffId)
  const clash = from && to && leaves.some((l) => l.person.id === staffId && l.from <= to && from <= l.to)
  const problem = !person ? "Choose a person" : !from ? "Choose the dates" : clash ? "Leave is already marked on some of these days" : ""
  const group = (label: string, list: StaffMember[]) => ({ group: label, items: list.map((p) => ({ value: p.id, label: `${p.name} · ${p.role}` })) })
  return (
    <FormDialog
      icon={CalendarOff}
      title="Add leave"
      description="They show as away on these days"
      problem={problem}
      submit="Add leave"
      onClose={onClose}
      onSubmit={async () => {
        if (!person || !from || !to) return
        await change(api.leaves.add({ leaveRequest: { staffId: person.id, from: dayjs(from).toDate(), to: dayjs(to).toDate(), reason } }), leaveList)
        toast.success(`Leave of ${person.name} added`, { description: from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}` })
        onClose()
      }}
      className="sm:max-w-lg"
    >
      <Select label="Who" required searchable placeholder="Choose a doctor or staff member" nothingFoundMessage="Nobody found" data={[group("Doctors", people.filter((p) => p.kind === "Doctor")), group("Other staff", people.filter((p) => p.kind !== "Doctor"))]} value={staffId} onChange={setStaffId} comboboxProps={inDialog} />
      <DatePickerInput type="range" allowSingleDateInRange label="Dates" required placeholder="First day – last day" description="For one day, click the same date twice" valueFormat="DD MMM YYYY" minDate={today} defaultDate={from ?? today} value={range} onChange={setRange} popoverProps={{ withinPortal: false, shadow: "md" }} />
      <Select label="Reason" allowDeselect={false} data={LEAVE_REASONS} value={reason} onChange={(v) => v && setReason(v)} comboboxProps={inDialog} />
    </FormDialog>
  )
}
