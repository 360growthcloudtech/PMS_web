"use client"

import { useState } from "react"
import { Select } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarOff, CircleAlert, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { addLeave, removeLeave, useClinicSetup } from "@/components/use-clinic-setup"
import { TODAY } from "@/lib/data"
import { formatDate, formatDateShort, ROLE_LABELS } from "@/lib/format"
import type { Staff } from "@/lib/types"

const LEAVE_REASONS = ["On leave", "Sick leave", "Holiday", "Training", "Conference"]

/** Mark someone away, and see or remove leave already marked. */
export function LeaveDialog({ people, onClose }: { people: Staff[]; onClose: () => void }) {
  const { appointments } = useAppointments()
  const { leaves } = useClinicSetup()
  const coming = leaves.filter((l) => l.to >= TODAY && people.some((s) => s.id === l.staffId)).sort((a, b) => a.from.localeCompare(b.from))
  const [staffId, setStaffId] = useState<string | null>(null)
  const [range, setRange] = useState<[string | null, string | null]>([null, null])
  const [reason, setReason] = useState(LEAVE_REASONS[0])
  const from = range[0]
  const to = range[1] ?? from
  const person = people.find((p) => p.id === staffId)
  const booked = from && to ? appointments.filter((a) => (a.doctorId === staffId || a.therapistId === staffId) && a.date >= from && a.date <= to && ["Booked", "Confirmed"].includes(a.status)).length : 0
  const clash = from && to && leaves.some((l) => l.staffId === staffId && l.from <= to && from <= l.to)
  const problem = !person ? "Choose a person" : !from ? "Choose the dates" : clash ? "Leave is already marked on some of these days" : ""
  return (
    <FormDialog
      icon={CalendarOff}
      title="Leave"
      description="They show as away on these days, and booking warns staff"
      problem={problem}
      submit="Mark leave"
      onClose={onClose}
      onSubmit={() => {
        if (!person || !from || !to) return
        addLeave({ staffId: person.id, from, to, reason })
        toast.success(`${person.name} is away`, { description: from === to ? formatDate(from) : `${formatDate(from)} to ${formatDate(to)}` })
        onClose()
      }}
      className="sm:max-w-lg"
    >
      <Select label="Who" required searchable placeholder="Choose a doctor or staff member" nothingFoundMessage="Nobody found" data={people.map((p) => ({ value: p.id, label: `${p.name} · ${ROLE_LABELS[p.role]}` }))} value={staffId} onChange={setStaffId} comboboxProps={inDialog} />
      <DatePickerInput type="range" allowSingleDateInRange label="Dates" required placeholder="First day – last day" description="For one day, click the same date twice" valueFormat="DD MMM YYYY" minDate={TODAY} defaultDate={TODAY} value={range} onChange={setRange} popoverProps={{ withinPortal: false, shadow: "md" }} />
      <Select label="Reason" allowDeselect={false} data={LEAVE_REASONS} value={reason} onChange={(v) => v && setReason(v)} comboboxProps={inDialog} />
      {booked > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          {booked === 1 ? "1 appointment is" : `${booked} appointments are`} already booked on these days. Move {booked === 1 ? "it" : "them"} from the calendar.
        </p>
      )}
      {coming.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-medium">Coming up</h3>
          <ul className="max-h-44 divide-y overflow-y-auto rounded-lg border">
            {coming.map((l) => {
              const name = people.find((s) => s.id === l.staffId)?.name
              return (
                <li key={l.id} className="flex items-center gap-2 px-3 py-1.5 text-[13px]">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-medium">{name}</b>
                    <span className="block text-xs text-muted-foreground">
                      {l.reason} · {l.from === l.to ? formatDate(l.from) : `${formatDateShort(l.from)} – ${formatDate(l.to)}`}
                    </span>
                  </span>
                  <Button type="button" variant="ghost" size="icon-sm" title="Remove leave" aria-label={`Remove leave of ${name}`} onClick={() => removeLeave(l.id)}>
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </FormDialog>
  )
}
