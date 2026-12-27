"use client"

import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { CalendarOff, Clock, IndianRupee, Lock, Mail, Pencil, Phone, ShieldCheck, Star, Stethoscope, UserPlus, UserRound, Users } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { useCurrentUser } from "@/components/current-user"
import { DataGrid } from "@/components/data-grid"
import { StatusCell } from "@/components/grid-cells"
import { AccessDialog } from "@/components/modules/admin/access-dialog"
import { LeaveDialog } from "@/components/modules/admin/leave-dialog"
import { StaffDialog } from "@/components/modules/admin/staff-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { accessOf, useClinicSettings } from "@/components/use-clinic-settings"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { useRoleName } from "@/components/use-clinic-users"
import { BigButton, OneScreen, StatStrip, type Stat } from "@/components/workbench"
import { presetOf, type StaffAccess } from "@/lib/access"
import { addDays, branchName, inBranch, isSeveral, procedureName, TODAY } from "@/lib/data"
import { formatDateShort, formatINR, formatTime, initials, ROLE_LABELS } from "@/lib/format"
import { hoursLines, hoursSummary, modeOf, shiftText, VISIT_MODES } from "@/lib/schedule"
import type { Role, Staff } from "@/lib/types"
import { cn } from "@/lib/utils"

export function DoctorProfileCard({ d, onEdit }: { d: Staff; onEdit?: () => void }) {
  const { days, time } = hoursSummary(d.hours)
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-primary/10 text-primary">{initials(d.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{d.name}</p>
            <p className="truncate text-xs text-muted-foreground">{d.qualification}</p>
            <p className="truncate text-xs font-medium text-primary">{d.speciality}</p>
          </div>
          <span className="flex items-center gap-1 text-sm font-medium">
            <Star className="size-3.5 fill-amber-400 text-amber-400" /> {d.rating || "New"}
          </span>
          {onEdit && (
            <Button variant="ghost" size="icon-sm" className="-mt-1 -mr-1" aria-label={`Edit ${d.name}`} onClick={onEdit}>
              <Pencil />
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="size-3.5" /> {time}
          </span>
          <span>{days}</span>
          <span className="flex items-center gap-1.5">
            <IndianRupee className="size-3.5" /> {formatINR(d.fee ?? 0)} consult
          </span>
          <span>{d.experience} yrs experience</span>
          <span className="flex items-center gap-1.5">
            <Phone className="size-3.5" /> {d.phone}
          </span>
          <span className="flex items-center gap-1.5 truncate">
            <Mail className="size-3.5" /> {d.email.split("@")[0] || "No email"}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {d.procedures?.map((p) => (
            <Badge key={p} variant="outline" className="text-[11px]">
              {procedureName(p)}
            </Badge>
          ))}
        </div>
        <div className="flex items-center justify-between border-t pt-2 text-xs">
          <span className="text-muted-foreground">{branchName(d.branchId)}</span>
          <StatusBadge status={d.status} />
        </div>
      </CardContent>
    </Card>
  )
}

const GRID: GridOptions = {
  rowHeight: 52,
  headerHeight: 36,
  tooltipShowDelay: 300,
  // Headers only sort; the page has its own filters.
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "50px" } },
}

type Row = Staff & { access: StaffAccess; /** Role under User management, for users. */ userRole?: string; lastSeen: string; /** Last day of the leave they are on today. */ awayTill?: string }

const seesPatients = (s: Staff) => s.role === "doctor" || s.role === "therapist"
const hoursText = (s: Staff) =>
  hoursLines(s.hours)
    .map((l) => `${l.days}: ${shiftText(l.shift)}${seesPatients(s) ? `, ${VISIT_MODES[modeOf(l.shift)].toLowerCase()}` : ""}`)
    .join(" · ")

function HoursCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  const { days, time } = hoursSummary(data.hours)
  return (
    <div className="flex h-full flex-col justify-center leading-tight">
      <span className="truncate">{time}</span>
      <span className={cn("mt-0.5 truncate text-[11px]", data.awayTill ? "font-medium text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>{data.awayTill ? `Away till ${formatDateShort(data.awayTill)}` : days}</span>
    </div>
  )
}

function NameCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  return (
    <div className="flex h-full items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-semibold text-primary">{initials(data.name)}</span>
      <div className="min-w-0 leading-tight">
        <div className="truncate font-medium">{data.name}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{[ROLE_LABELS[data.role], data.speciality].filter(Boolean).join(" · ")}</div>
      </div>
    </div>
  )
}

function AccessCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  const { login, levels } = data.access
  const preset = data.userRole ?? presetOf(levels)
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 align-middle text-xs leading-none font-medium", !login ? "bg-muted text-muted-foreground" : preset === "Administrator" ? "bg-violet-500/10 text-violet-700 dark:text-violet-300" : "bg-primary/10 text-primary")}>
      {login ? <ShieldCheck className="size-3.5" /> : <Lock className="size-3.5" />}
      {login ? preset : "No access"}
    </span>
  )
}

const alertText = ({ access }: Row) => {
  const on = Object.values(access.alerts).filter((s) => s !== "off")
  return on.length && access.channels.length ? `${on.length} by ${access.channels.join(", ")}` : "Off"
}

const FILTERS = {
  everyone: { label: "Everyone", hint: "All the people who work here", icon: Users, tone: "blue", match: () => true },
  doctors: { label: "Doctors", hint: "Show only doctors", icon: Stethoscope, tone: "sky", match: (r) => r.role === "doctor" },
  others: { label: "Other staff", hint: "Therapists, front desk, pharmacy and users", icon: UserRound, tone: "teal", match: (r) => r.role !== "doctor" },
  admins: { label: "Administrators", hint: "Can change everything, including staff and prices", icon: ShieldCheck, tone: "violet", match: (r) => r.access.login && presetOf(r.access.levels) === "Administrator" },
  locked: { label: "No access", hint: "Cannot sign in", icon: Lock, tone: "rose", match: (r) => !r.access.login },
} satisfies Record<string, Omit<Stat<string>, "id" | "value"> & { match: (r: Row) => boolean }>
type Filter = keyof typeof FILTERS

export function StaffModule() {
  const { branch } = useBranch()
  const { staff, leaves } = useClinicSetup()
  const { access } = useClinicSettings()
  const [dialog, setDialog] = useState<{ person?: Staff; role?: Role; permissions?: boolean } | null>(null)
  const [filter, setFilter] = useState<Filter>("everyone")
  const [leaveOpen, setLeaveOpen] = useState(false)
  const router = useRouter()
  const isOwner = useCurrentUser().role === "super_admin"
  const roleName = useRoleName()
  // The access of a user is set under User management.
  const openAccess = useCallback(
    (person: Row) => {
      if (person.role !== "user") setDialog({ person, permissions: true })
      else if (isOwner) router.push(`/super-admin/clinic-users?id=${person.id}`)
      else toast("Only the super admin can change the access of a user")
    },
    [isOwner, router]
  )


  const rows = useMemo<Row[]>(
    () =>
      inBranch(staff, branch)
        .filter((s) => s.role !== "super_admin")
        .map((s) => {
          const n = Number(s.id.slice(3))
          // Sample sign-in times; people added now have not signed in yet.
          const lastSeen = Number.isNaN(n) ? "Never" : n % 4 ? `${n % 4 === 1 ? "Today" : formatDateShort(addDays(TODAY, 1 - (n % 4)))}, ${formatTime(`${String(8 + (n % 4)).padStart(2, "0")}:${String((n * 7) % 60).padStart(2, "0")}`)}` : formatDateShort(addDays(TODAY, -4))
          return { ...s, access: accessOf(s, access), userRole: s.role === "user" ? roleName(s) : undefined, lastSeen, awayTill: leaves.find((l) => l.staffId === s.id && l.from <= TODAY && TODAY <= l.to)?.to }
        }),
    [staff, leaves, branch, access, roleName]
  )
  const away = leaves.filter((l) => l.to >= TODAY && rows.some((r) => r.id === l.staffId)).length
  const shown = useMemo(() => rows.filter(FILTERS[filter].match), [rows, filter])

  const columnDefs = useMemo<ColDef<Row>[]>(
    () => [
      { field: "name", minWidth: 215, flex: 1.6, pinned: "left", cellRenderer: NameCell, getQuickFilterText: (p) => `${p.data.name} ${p.data.speciality ?? ""} ${ROLE_LABELS[p.data.role]}` },
      { field: "role", valueFormatter: (p) => ROLE_LABELS[p.value], hide: true, context: { exportHidden: true } },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: !isSeveral(branch), minWidth: 122 },
      { field: "phone", headerName: "Mobile", minWidth: 148 },
      { colId: "hours", headerName: "Working hours", valueGetter: (p) => p.data && hoursText(p.data), cellRenderer: HoursCell, tooltipValueGetter: (p) => p.data && hoursText(p.data), minWidth: 125 },
      { headerName: "Access", valueGetter: (p) => p.data && (p.data.userRole ?? (p.data.access.login ? presetOf(p.data.access.levels) : "No access")), cellRenderer: AccessCell, minWidth: 130 },
      { field: "lastSeen", headerName: "Last active", minWidth: 145, sortable: false },
      { headerName: "Alerts", hide: isSeveral(branch), valueGetter: (p) => (p.data && alertText(p.data) !== "Off" ? `${alertText(p.data)[0]} on` : "Off"), minWidth: 90, headerTooltip: "How many kinds of messages they get: bookings, the day's schedule, chats", tooltipValueGetter: (p) => p.data && alertText(p.data) },
      { field: "status", cellRenderer: StatusCell, minWidth: 95 },
      {
        colId: "view",
        headerName: "",
        pinned: "right",
        width: 96,
        minWidth: 96,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Row>) =>
          data && (
            <div className="flex h-full items-center gap-1.5">
              <Button variant="ghost" size="icon-sm" className="bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground" title="Permissions and alerts" aria-label={`Permissions of ${data.name}`} onClick={() => openAccess(data)}>
                <ShieldCheck />
              </Button>
              <Button variant="ghost" size="icon-sm" className="bg-muted" title="Edit details and working hours" aria-label={`Edit ${data.name}`} onClick={() => setDialog({ person: data })}>
                <Pencil />
              </Button>
            </div>
          ),
      },
    ],
    [branch, openAccess]
  )
  // The row carries its access too; dialogs save only the person.
  const person = staff.find((s) => s.id === dialog?.person?.id)

  return (
    <OneScreen title="Practice staff">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" value={filter} onChange={setFilter} stats={(Object.keys(FILTERS) as Filter[]).map((id) => ({ ...FILTERS[id], id, value: rows.filter(FILTERS[id].match).length }))} />
        <BigButton icon={UserPlus} onClick={() => setDialog({ role: "receptionist" })}>
          Add staff
        </BigButton>
        <BigButton main icon={Stethoscope} onClick={() => setDialog({ role: "doctor" })}>
          Add doctor
        </BigButton>
      </div>
      <DataGrid fill gridOptions={GRID} rowData={shown} columnDefs={columnDefs} exportName="staff" toolbar={
          <Button variant="outline" size="sm" title="Mark someone away, or see who is on leave" onClick={() => setLeaveOpen(true)}>
            <CalendarOff /> Leave{away > 0 && ` (${away})`}
          </Button>
        } searchPlaceholder="Search name, role or speciality…" onRowClicked={openAccess} />
      {dialog && (dialog.permissions && person ? <AccessDialog person={person} onClose={() => setDialog(null)} /> : <StaffDialog person={person} role={dialog.role} onClose={() => setDialog(null)} />)}
      {leaveOpen && <LeaveDialog people={rows.filter((r) => r.status !== "Inactive")} onClose={() => setLeaveOpen(false)} />}
    </OneScreen>
  )
}
