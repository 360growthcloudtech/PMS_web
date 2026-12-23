"use client"

import { useRef, useState } from "react"
import dayjs from "dayjs"
import { Select as MantineSelect, Switch, TextInput } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarOff } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { staff, staffName, TODAY } from "@/lib/data"
import { addMinutes } from "@/lib/data/seed"
import { formatDate, formatTime } from "@/lib/format"

const TIMES = Array.from({ length: 45 }, (_, i) => addMinutes("09:00", i * 15)).map((t) => ({ value: t, label: formatTime(t) }))
const EVERYONE = "all"

export function BlockCalendarDialog({ branchId, defaultDate }: { branchId: string; defaultDate: string }) {
  const { addBlock } = useAppointments()
  const [open, setOpen] = useState(false)
  const returningFocus = useRef(false)
  const [doctorId, setDoctorId] = useState(EVERYONE)
  const [date, setDate] = useState(defaultDate)
  const [allDay, setAllDay] = useState(false)
  const [start, setStart] = useState("13:00")
  const [end, setEnd] = useState("14:00")
  const [reason, setReason] = useState("")

  const doctors = staff.filter((s) => s.branchId === branchId && s.role === "doctor")
  const who = doctors.some((d) => d.id === doctorId) ? doctorId : EVERYONE
  const invalid = !allDay && end <= start

  const save = () => {
    addBlock({
      branchId,
      doctorId: who === EVERYONE ? undefined : who,
      date,
      start: allDay ? "09:00" : start,
      end: allDay ? "20:00" : end,
      allDay,
      reason: reason.trim() || "Not available",
    })
    toast.success("Calendar blocked", {
      description: `${who === EVERYONE ? "All doctors" : staffName(who)} · ${formatDate(date)} · ${allDay ? "All day" : `${formatTime(start)} – ${formatTime(end)}`}`,
    })
    setReason("")
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setDate(defaultDate < TODAY ? TODAY : defaultDate)
        setOpen(o)
      }}
    >
      <Tooltip>
        <TooltipTrigger
          asChild
          onFocus={(e) => {
            // Closing the dialog focuses this button, which would pop the tooltip open again.
            if (returningFocus.current) e.preventDefault()
            returningFocus.current = false
          }}
        >
          <DialogTrigger asChild>
            <button className="flex h-12 w-full shrink-0 items-center justify-center gap-2 border-b bg-card text-sm! font-medium! transition hover:bg-muted/60">
              <CalendarOff className="size-4" /> Block Calendar
            </button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="right" className="block max-w-64 space-y-1 p-3">
          <p className="font-semibold">Block time on the calendar</p>
          <p>Use this when a doctor is on leave, at lunch or in a meeting. Patients cannot book that time online, and staff see a warning before booking it.</p>
        </TooltipContent>
      </Tooltip>
      <DialogContent
        onCloseAutoFocus={() => {
          returningFocus.current = true
        }}
      >
        <DialogHeader>
          <DialogTitle>Block calendar</DialogTitle>
          <DialogDescription>Existing appointments stay as they are. New bookings in this time show a conflict.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <MantineSelect
            label="Doctor"
            value={who}
            onChange={(v) => v && setDoctorId(v)}
            data={[{ value: EVERYONE, label: "All doctors" }, ...doctors.map((d) => ({ value: d.id, label: d.name }))]}
            allowDeselect={false}
            comboboxProps={{ withinPortal: false }}
          />
          <DatePickerInput
            label="Date"
            value={dayjs(date).toDate()}
            minDate={dayjs(TODAY).toDate()}
            onChange={(d) => d && setDate(dayjs(d).format("YYYY-MM-DD"))}
            valueFormat="DD MMM YYYY"
            popoverProps={{ withinPortal: false }}
          />
          <Switch className="col-span-2" label="All day" checked={allDay} onChange={(e) => setAllDay(e.currentTarget.checked)} />
          {!allDay && (
            <>
              <MantineSelect label="From" value={start} onChange={(v) => v && setStart(v)} data={TIMES} allowDeselect={false} comboboxProps={{ withinPortal: false }} />
              <MantineSelect
                label="To"
                value={end}
                onChange={(v) => v && setEnd(v)}
                data={TIMES}
                allowDeselect={false}
                error={invalid && "Must be after the start time"}
                comboboxProps={{ withinPortal: false }}
              />
            </>
          )}
          <TextInput className="col-span-2" label="Reason" placeholder="Leave, conference, lunch…" value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button disabled={invalid} onClick={save}>
            Block time
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
