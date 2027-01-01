"use client"

import { useState } from "react"
import { Eye, Pencil, Stethoscope, Trash2, UserPlus, UserRound, UserRoundX, Users } from "lucide-react"
import { toast } from "sonner"
import { BranchBoard } from "@/components/branch-board"
import { FormDialog } from "@/components/form-dialog"
import { LeaveBar } from "@/components/modules/admin/leave-today"
import { StaffDialog } from "@/components/modules/admin/staff-dialog"
import { Button } from "@/components/ui/button"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, StatStrip, type Stat } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Branch, RoleKind, StaffChoices, StaffMember } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, change, leaveList, staffChoices, staffList } from "@/lib/clinic-data"
import { formatDateShort, formatINR, initials } from "@/lib/format"
import { leavesOf, type StaffLeave } from "@/lib/leave"
import { hoursLines, modeOf, shiftText, VISIT_MODES } from "@/lib/schedule"
import { seesPatients, showMobile, STATUS_LABELS, weekOfHours } from "@/lib/staff"

const works = (s: StaffMember) => s.status !== "Left"
const FILTERS = {
  everyone: { title: "All staff", label: "Everyone", hint: "All the people who work here", icon: Users, tone: "blue", match: works },
  doctors: { title: "All doctors", label: "Doctors", hint: "Show only doctors", icon: Stethoscope, tone: "sky", match: (s) => works(s) && s.kind === "Doctor" },
  others: { title: "Other staff", label: "Other staff", hint: "Therapists, front desk, pharmacy", icon: UserRound, tone: "teal", match: (s) => works(s) && s.kind !== "Doctor" },
  left: { title: "Inactive", label: "Inactive", hint: "People who do not work here any more", icon: UserRoundX, tone: "amber", match: (s) => !works(s) },
} satisfies Record<string, Omit<Stat<string>, "id" | "value"> & { title: string; match: (s: StaffMember) => boolean }>
type Filter = keyof typeof FILTERS

/** Everything about a person, only to read. */
function ViewDialog({ person, branches, leave, choices, onEdit, onClose }: { person: StaffMember; branches: Branch[]; leave?: StaffLeave; choices: StaffChoices; onEdit: () => void; onClose: () => void }) {
  const treats = seesPatients(person)
  const hours = hoursLines(weekOfHours(person.hours))
  const treatments = choices.treatments.filter((t) => person.treatmentIds.includes(t.id)).map((t) => t.name)
  const details = [
    ["Status", STATUS_LABELS[person.status] + (leave ? `, away till ${formatDateShort(leave.to)}` : "")],
    [person.branchIds.length > 1 ? "Branches" : "Branch", branches.filter((b) => person.branchIds.includes(b.id)).map((b) => b.name).join(", ") || person.branch],
    ["Mobile", showMobile(person.mobile)],
    ["Email", person.email],
    ["Speciality", person.speciality],
    ["Qualification", person.qualification],
    ["Experience", person.experienceYears == null ? "" : `${person.experienceYears} ${person.experienceYears === 1 ? "year" : "years"}`],
    ...(person.kind === "Doctor" ? [["Consultation fee", person.consultFee == null ? "" : formatINR(person.consultFee)]] : []),
    ...(treats ? [["Treatments", treatments.join(", ")]] : []),
  ]
  return (
    <FormDialog className="sm:max-w-lg" icon={person.kind === "Doctor" ? Stethoscope : UserRound} title={person.name} description={person.role} submit="Edit" onSubmit={onEdit} onClose={onClose}>
      <dl className="divide-y rounded-xl border text-[13px]">
        {details.map(([label, value]) => (
          <div key={label} className="flex gap-3 px-3 py-2">
            <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 flex-1 break-words">{value || "Not added"}</dd>
          </div>
        ))}
        <div className="flex gap-3 px-3 py-2">
          <dt className="w-28 shrink-0 text-muted-foreground">Working hours</dt>
          <dd className="min-w-0 flex-1 space-y-0.5">
            {hours.map(({ days, shift }) => (
              <p key={days}>{`${days}: ${shiftText(shift)}${treats && shift ? `, ${VISIT_MODES[modeOf(shift)].toLowerCase()}` : ""}`}</p>
            ))}
          </dd>
        </div>
      </dl>
    </FormDialog>
  )
}

function DeleteDialog({ person, onClose }: { person: StaffMember; onClose: () => void }) {
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${person.name}?`}
      description="They leave the list and every branch"
      submit="Delete"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.staff.remove({ id: person.id }), staffList, leaveList, branchList)
        toast.success(`${person.name} deleted`)
        onClose()
      }}
    >
      <p className="text-[13px] text-muted-foreground">This cannot be undone. Old visits and bills stay.{works(person) && " If they only stopped working here, set the status to Inactive under Edit instead."}</p>
    </FormDialog>
  )
}

type Open = { add: RoleKind } | { view: StaffMember } | { edit: StaffMember } | { remove: StaffMember }

export function StaffModule() {
  const staffNow = useShared(staffList)
  const leavesNow = useShared(leaveList)
  const choicesNow = useShared(staffChoices)
  const branchesNow = useShared(branchList)
  const [dialog, setDialog] = useState<Open | null>(null)
  const [filter, setFilter] = useState<Filter>("everyone")
  const close = () => setDialog(null)

  const waiting = [staffNow, leavesNow, choicesNow, branchesNow]
  const [staff, marked, choices, branches] = [staffNow.data, leavesNow.data, choicesNow.data, branchesNow.data]
  if (!staff || !marked || !choices || !branches)
    return <Unready title="Practice staff" problem={waiting.find((w) => w.problem)?.problem} retry={() => [staffList, leaveList, staffChoices, branchList].forEach((list) => void list.reload())} />

  const hasLeft = staff.some((s) => !works(s))
  const shown = filter === "left" && !hasLeft ? "everyone" : filter
  const { title, match } = FILTERS[shown]
  const leaves = leavesOf(marked, staff)
  const awayNow = (id: string) => leaves.find((l) => l.person.id === id && l.when === "now")
  return (
    <OneScreen title="Practice staff">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" value={shown} onChange={setFilter} stats={(Object.keys(FILTERS) as Filter[]).filter((id) => id !== "left" || hasLeft).map((id) => ({ ...FILTERS[id], id, value: staff.filter(FILTERS[id].match).length }))} />
        <BigButton icon={UserPlus} onClick={() => setDialog({ add: "Other" })}>
          Add staff
        </BigButton>
        <BigButton main icon={Stethoscope} onClick={() => setDialog({ add: "Doctor" })}>
          Add doctor
        </BigButton>
      </div>
      <LeaveBar leaves={leaves} />
      <BranchBoard
        title={title}
        words={["person", "people"]}
        branches={branches}
        items={staff.filter(match).map((s) => {
          const leave = awayNow(s.id)
          return {
            id: s.id,
            name: s.name,
            sub: s.role,
            avatar: { text: initials(s.name), tone: s.kind === "Doctor" ? "sky" : "teal" },
            branchIds: works(s) ? s.branchIds : [],
            needsOne: true,
            onlyOne: s.kind !== "Doctor",
            locked: works(s) ? undefined : "Inactive",
            note: leave && `On leave till ${formatDateShort(leave.to)}`,
          }
        })}
        onSet={(inBranchRequest) => change(api.staff.setInBranch({ inBranchRequest }), staffList)}
        actions={({ id, name }) => {
          const person = staff.find((s) => s.id === id)!
          return (
            <>
              <Button variant="ghost" size="icon-xs" title="View" aria-label={`View ${name}`} onClick={() => setDialog({ view: person })}>
                <Eye />
              </Button>
              <Button variant="ghost" size="icon-xs" title="Edit" aria-label={`Edit ${name}`} onClick={() => setDialog({ edit: person })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-xs" className="hover:text-destructive" title="Delete" aria-label={`Delete ${name}`} onClick={() => setDialog({ remove: person })}>
                <Trash2 />
              </Button>
            </>
          )
        }}
      />
      {dialog && "view" in dialog && <ViewDialog person={dialog.view} branches={branches} leave={awayNow(dialog.view.id)} choices={choices} onEdit={() => setDialog({ edit: dialog.view })} onClose={close} />}
      {dialog && ("edit" in dialog || "add" in dialog) && <StaffDialog person={"edit" in dialog ? dialog.edit : undefined} kind={"add" in dialog ? dialog.add : undefined} choices={choices} branches={branches} people={staff} onClose={close} />}
      {dialog && "remove" in dialog && <DeleteDialog person={dialog.remove} onClose={close} />}
    </OneScreen>
  )
}
