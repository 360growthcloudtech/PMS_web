"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import dayjs from "dayjs"
import { ArrowLeft, CalendarCheck, CalendarClock, CalendarDays, CalendarOff, ChevronLeft, ChevronRight, History, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { LeaveDialog } from "@/components/modules/admin/leave-dialog"
import { Button } from "@/components/ui/button"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, Pane, Segments, StatStrip, TONES, type Stat } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { StaffMember } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { change, leaveList, staffList } from "@/lib/clinic-data"
import { formatDate, formatMonth, initials, weekday } from "@/lib/format"
import { dayText, daysAway, leaveDays, leavesOf, type StaffLeave } from "@/lib/leave"
import { cn } from "@/lib/utils"

const FILTERS = {
  now: { title: "On leave today", label: "Today", hint: "Away today", none: "Nobody is on leave today", icon: CalendarOff, tone: "rose" },
  coming: { title: "Coming up", label: "Coming up", hint: "Leave that starts later", none: "No leave is planned", icon: CalendarClock, tone: "blue" },
  past: { title: "Past leave", label: "Past", hint: "Leave of the last 12 months that is over", none: "No past leave", icon: History, tone: "amber" },
} satisfies Record<StaffLeave["when"], Omit<Stat<string>, "id" | "value"> & { title: string; none: string }>
type When = keyof typeof FILTERS
const LOOKS: Record<When, string> = { now: "bg-rose-500 text-white", coming: "bg-primary text-primary-foreground", past: "bg-muted-foreground/40" }

export function PersonMark({ person, className }: { person: StaffMember; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-xs font-semibold", TONES[person.kind === "Doctor" ? "sky" : "teal"], className)}>
      {initials(person.name)}
    </span>
  )
}

/** One line for each person and a box for each day. A free day can be clicked to add leave. */
function MonthPane({ people, leaves, onAdd }: { people: StaffMember[]; leaves: StaffLeave[]; onAdd: (start: { staffId: string; day: string }) => void }) {
  const today = dayText(new Date())
  const [month, setMonth] = useState(today.slice(0, 7))
  const [who, setWho] = useState<"doctors" | "everyone">("doctors")
  const first = dayjs(`${month}-01`)
  const days = Array.from({ length: first.daysInMonth() }, (_, i) => dayText(first.add(i, "day")))
  const rows = people.filter((p) => who === "everyone" || p.kind === "Doctor").sort((a, b) => Number(b.kind === "Doctor") - Number(a.kind === "Doctor") || a.name.localeCompare(b.name))
  const go = (months: number) => setMonth(first.add(months, "month").format("YYYY-MM"))
  return (
    <Pane
      icon={CalendarDays}
      title={formatMonth(month)}
      note="Click a free day to add leave"
      className="flex-1 max-lg:h-[70dvh]"
      bodyClassName="overflow-auto p-0"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Segments label="Who" options={[{ value: "doctors", label: "Doctors" }, { value: "everyone", label: "Everyone" }]} value={who} onChange={setWho} />
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" title="Month before" aria-label="Month before" onClick={() => go(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" className="text-[13px]!" disabled={month === today.slice(0, 7)} onClick={() => setMonth(today.slice(0, 7))}>
              This month
            </Button>
            <Button variant="outline" size="icon-sm" title="Month after" aria-label="Month after" onClick={() => go(1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
      }
      footer={
        <ul aria-label="What the colours mean" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(Object.keys(FILTERS) as When[]).map((id) => (
            <li key={id} className="flex items-center gap-1.5">
              <span className={cn("size-3 rounded", LOOKS[id])} aria-hidden /> {{ now: "Away now", coming: "Coming up", past: "Over" }[id]}
            </li>
          ))}
        </ul>
      }
    >
      <table className="w-full table-fixed border-separate border-spacing-0 text-xs" style={{ minWidth: `${10 + days.length * 1.5}rem` }}>
        <caption className="sr-only">Leave in {formatMonth(month)}</caption>
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="sticky top-0 left-0 z-20 w-40 border-r border-b bg-card px-3 text-left font-medium">
              Name
            </th>
            {days.map((d) => (
              <th key={d} scope="col" className={cn("sticky top-0 z-10 border-b bg-card py-1.5 text-center font-normal", weekday(d) === "Sun" && "text-rose-600 dark:text-rose-400", d === today && "font-semibold text-primary")}>
                <span className="block text-[10px]">{weekday(d)[0]}</span>
                <span className={cn("mx-auto grid size-5.5 place-items-center rounded-full tabular-nums", d === today && "bg-primary text-primary-foreground")}>{Number(d.slice(8))}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id} className="group">
              <th scope="row" className="sticky left-0 z-10 h-12 border-r border-b bg-card px-3 text-left font-medium group-hover:bg-muted">
                <span className="flex items-center gap-2">
                  <PersonMark person={p} className="size-7 text-[11px]" />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[13px]">{p.name}</span>
                    {p.kind !== "Doctor" && <span className="block truncate font-normal text-muted-foreground">{p.role}</span>}
                  </span>
                </span>
              </th>
              {days.map((d) => {
                const leave = leaves.find((l) => l.person.id === p.id && l.from <= d && d <= l.to)
                return (
                  <td key={d} className={cn("h-12 border-b p-0", weekday(d) === "Sun" && "bg-muted/60", d === today && "bg-primary/5")}>
                    {leave ? (
                      <span title={`${p.name}: ${leave.reason}, ${leaveDays(leave)}`} className={cn("block h-6", LOOKS[leave.when], d === leave.from && "ml-0.5 rounded-l-md", d === leave.to && "mr-0.5 rounded-r-md")}>
                        <span className="sr-only">{leave.reason}</span>
                      </span>
                    ) : (
                      d >= today && (
                        // The button "Add leave" does the same for the keyboard.
                        <button type="button" tabIndex={-1} aria-label={`Add leave for ${p.name} on ${formatDate(d)}`} title={`Add leave on ${formatDate(d)}`} onClick={() => onAdd({ staffId: p.id, day: d })} className="grid size-full place-items-center text-primary opacity-0 hover:bg-primary/10 hover:opacity-100">
                          <Plus className="size-3.5" aria-hidden />
                        </button>
                      )
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="p-8 text-center text-[13px] text-muted-foreground">{who === "doctors" ? "No doctors yet" : "No staff yet"}</p>}
    </Pane>
  )
}

function RemoveDialog({ leave, onClose }: { leave: StaffLeave; onClose: () => void }) {
  const { person, reason, when } = leave
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Remove leave of ${person.name}?`}
      description={`${reason}, ${leaveDays(leave)}`}
      submit="Remove leave"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.leaves.remove({ id: leave.id }), leaveList)
        toast.success(`Leave of ${person.name} removed`)
        onClose()
      }}
    >
      <p className="text-[13px] text-muted-foreground">{when === "now" ? "They show as working again from today." : "They show as working on these days."}</p>
    </FormDialog>
  )
}

/** Who is away and when, and the place to add leave. */
export function LeaveModule() {
  const router = useRouter()
  const staffNow = useShared(staffList)
  const leavesNow = useShared(leaveList)
  const [picked, setPicked] = useState<When>()
  const [dialog, setDialog] = useState<{ add: { staffId: string; day: string } | undefined } | { remove: StaffLeave } | null>(null)
  if (!staffNow.data || !leavesNow.data) return <Unready title="Leave" problem={staffNow.problem ?? leavesNow.problem} retry={() => [staffList, leaveList].forEach((list) => void list.reload())} />

  const people = staffNow.data.filter((s) => s.status !== "Left")
  const leaves = leavesOf(leavesNow.data, people)
  const inList = (when: When) => leaves.filter((l) => l.when === when)
  const shown = picked ?? (inList("now").length || !inList("coming").length ? "now" : "coming")
  // The last one that ended comes first.
  const list = shown === "past" ? inList("past").sort((a, b) => b.to.localeCompare(a.to)) : shown === "coming" ? inList("coming").sort((a, b) => a.from.localeCompare(b.from)) : inList("now")
  const { title, none, icon, tone } = FILTERS[shown]
  return (
    <OneScreen title="Leave">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <BigButton icon={ArrowLeft} onClick={() => router.push("/super-admin/staff")}>
          Staff
        </BigButton>
        <StatStrip label="Show" value={shown} onChange={setPicked} stats={(Object.keys(FILTERS) as When[]).map((id) => ({ ...FILTERS[id], id, value: inList(id).length }))} />
        <BigButton main icon={Plus} onClick={() => setDialog({ add: undefined })}>
          Add leave
        </BigButton>
      </div>
      <div className="flex min-h-0 flex-1 gap-4 max-lg:flex-col">
        <Pane icon={icon} tone={tone} title={title} note={`${list.length} ${list.length === 1 ? "entry" : "entries"}`} className="shrink-0 max-lg:max-h-[60dvh] lg:w-88" bodyClassName="p-2">
          <ul className="space-y-2">
            {list.map((l) => (
              <li key={l.id} className="rounded-xl border bg-card p-3 text-[13px] shadow-xs">
                <div className="flex items-center gap-2.5">
                  <PersonMark person={l.person} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <b className="block truncate font-medium">{l.person.name}</b>
                    <span className="block truncate text-xs text-muted-foreground">{[l.person.role, l.person.speciality].filter(Boolean).join(" · ")}</span>
                  </span>
                  {l.when !== "past" && (
                    <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" title="Remove leave" aria-label={`Remove leave of ${l.person.name}`} onClick={() => setDialog({ remove: l })}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className={cn("rounded-md px-1.5 py-0.5 font-medium", TONES[tone])}>{leaveDays(l)}</span>
                  <span className="text-muted-foreground">
                    {daysAway(l)} · {l.reason}
                  </span>
                </div>
              </li>
            ))}
            {!list.length && (
              <li className="grid justify-items-center gap-2 p-8 text-center text-[13px] text-muted-foreground">
                <CalendarCheck className="size-6 text-emerald-600" aria-hidden />
                {none}
              </li>
            )}
          </ul>
        </Pane>
        <MonthPane people={people} leaves={leaves} onAdd={(add) => setDialog({ add })} />
      </div>
      {dialog && "add" in dialog && <LeaveDialog people={people} leaves={leaves} start={dialog.add} onClose={() => setDialog(null)} />}
      {dialog && "remove" in dialog && <RemoveDialog leave={dialog.remove} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
