"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import {
  ArrowLeft,
  Building,
  CalendarDays,
  CircleAlert,
  DoorOpen,
  EllipsisVertical,
  IndianRupee,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Save,
  Search,
  Trash2,
  UserRound,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { inrFormatter, PersonCell, StatusCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { addDays, appointments, invoices, ORGANISATION, procedures, staff, sumInvoices, TODAY } from "@/lib/data"
import { formatINRCompact, ROLE_LABELS } from "@/lib/format"
import { hoursSummary } from "@/lib/schedule"
import type { Branch, BranchHours, Procedure, Room, RoomType, Staff } from "@/lib/types"

const DAYS: BranchHours["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const ROOM_TYPES: RoomType[] = ["Consultation", "Procedure", "Laser", "OT", "Hair Transplant"]
const ROOM_STATUSES: Room["status"][] = ["Available", "Occupied", "Cleaning", "Maintenance"]
const STATUSES: Branch["status"][] = ["Active", "Onboarding", "Inactive"]
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** Per-day hours, derived from the summary string ("09:00 – 20:00") when not set. */
function hoursOf(b: Branch): BranchHours[] {
  if (b.hours) return b.hours
  const [open = "10:00", close = "19:00"] = b.openingHours.split("–").map((s) => s.trim())
  return DAYS.map((day) => ({ day, open, close, closed: false }))
}

function summariseHours(hours: BranchHours[]) {
  const open = hours.filter((h) => !h.closed)
  if (!open.length) return "Closed"
  const first = open[0]
  return open.every((h) => h.open === first.open && h.close === first.close) ? `${first.open} – ${first.close}` : "Varies by day"
}

function useBranchStats(branchId: string) {
  const { roomList } = useBranch()
  return useMemo(() => {
    const from = addDays(TODAY, -29)
    return {
      rooms: roomList.filter((r) => r.branchId === branchId).length,
      staff: staff.filter((s) => s.branchId === branchId).length,
      doctors: staff.filter((s) => s.branchId === branchId && s.role === "doctor").length,
      today: appointments.filter((a) => a.branchId === branchId && a.date === TODAY).length,
      revenue: sumInvoices(invoices.filter((i) => i.branchId === branchId && i.date >= from)).collected,
    }
  }, [branchId, roomList])
}

// ---------------------------------------------------------------------------
// Add / edit form
// ---------------------------------------------------------------------------
type Draft = Pick<Branch, "name" | "code" | "city" | "address" | "phone" | "manager" | "status"> & {
  email: string
  gstin: string
}

const EMPTY: Draft = { name: "", code: "", city: "", address: "", phone: "", manager: "", status: "Onboarding", email: "", gstin: "" }

export function BranchFormSheet({ branch, open, onOpenChange }: { branch?: Branch; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { branchList, addBranch, updateBranch } = useBranch()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [touched, setTouched] = useState(false)

  // Reset the form whenever the sheet opens for a different branch.
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  const key = open ? branch?.id ?? "new" : null
  if (key !== openedFor) {
    setOpenedFor(key)
    setTouched(false)
    setDraft(branch ? { ...EMPTY, ...branch, email: branch.email ?? "", gstin: branch.gstin ?? "" } : EMPTY)
  }

  const set = (k: keyof Draft, v: string) => setDraft((d) => ({ ...d, [k]: k === "code" || k === "gstin" ? v.toUpperCase() : v }))
  const errors: Partial<Record<keyof Draft, string>> = {}
  if (!draft.name.trim()) errors.name = "Required"
  if (!/^[A-Z]{3,4}$/.test(draft.code)) errors.code = "3–4 letters, e.g. HYD"
  else if (!branch && branchList.some((b) => b.code === draft.code)) errors.code = "Code already in use"
  if (!draft.city.trim()) errors.city = "Required"
  if (!draft.address.trim()) errors.address = "Required"
  if (draft.gstin && !GSTIN_RE.test(draft.gstin)) errors.gstin = "Invalid GSTIN format"
  const valid = Object.keys(errors).length === 0

  const save = () => {
    setTouched(true)
    if (!valid) return
    const { email, gstin, ...rest } = draft
    if (branch) {
      updateBranch(branch.id, { ...rest, email: email || undefined, gstin: gstin || undefined })
      toast.success(`${draft.name} updated`)
    } else {
      addBranch({ ...rest, email: email || undefined, gstin: gstin || undefined, openingHours: "10:00 – 19:00" })
      toast.success(`${draft.name} branch created`, { description: "Add rooms and assign staff to start taking bookings" })
    }
    onOpenChange(false)
  }

  const field = (k: keyof Draft, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`bf-${k}`}>{label}</Label>
      <Input id={`bf-${k}`} value={draft[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={touched && !!errors[k]} {...props} />
      {touched && errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{branch ? `Edit ${branch.name}` : "Add branch"}</SheetTitle>
          <SheetDescription>New branches share the patient database, procedure master and reports.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 px-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{field("name", "Branch name *", { placeholder: "e.g. Jubilee Hills" })}</div>
          {field("code", "Branch code *", { placeholder: "HYD", maxLength: 4, disabled: !!branch })}
          {field("city", "City *", { placeholder: "Hyderabad" })}
          <div className="sm:col-span-2">{field("address", "Address *")}</div>
          {field("phone", "Phone", { placeholder: "+91 40 …" })}
          {field("email", "Branch email", { type: "email", placeholder: "hyd@skinfinityderma.in" })}
          <div className="space-y-1.5">
            <Label>Branch manager</Label>
            <Select value={draft.manager} onValueChange={(v) => set("manager", v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select manager" />
              </SelectTrigger>
              <SelectContent>
                {staff
                  .filter((s) => s.role === "manager" || s.role === "admin")
                  .map((s) => (
                    <SelectItem key={s.id} value={s.name}>
                      {s.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          {field("gstin", "GSTIN", { placeholder: ORGANISATION.gstin, maxLength: 15 })}
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Status</Label>
            <ToggleGroup type="single" variant="outline" value={draft.status} onValueChange={(v) => v && set("status", v)} className="w-full">
              {STATUSES.map((s) => (
                <ToggleGroupItem key={s} value={s} className="flex-1">
                  {s}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">Only Active branches accept bookings and appear in the branch switcher.</p>
          </div>
        </div>
        <SheetFooter className="flex-row justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>{branch ? "Save changes" : "Create branch"}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------
function BranchCard({ b, onEdit }: { b: Branch; onEdit: () => void }) {
  const { updateBranch } = useBranch()
  const s = useBranchStats(b.id)
  return (
    <Card className={b.status === "Inactive" ? "opacity-60" : undefined}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 font-mono text-xs font-semibold text-primary">{b.code}</span>
          <span>
            {b.name}
            <span className="block text-xs font-normal text-muted-foreground">{b.city}</span>
          </span>
        </CardTitle>
        <CardAction className="flex items-center gap-1">
          <StatusBadge status={b.status} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${b.name}`}>
                <EllipsisVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil /> Edit details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {STATUSES.filter((st) => st !== b.status).map((st) => (
                <DropdownMenuItem
                  key={st}
                  variant={st === "Inactive" ? "destructive" : "default"}
                  onClick={() => {
                    updateBranch(b.id, { status: st })
                    toast.success(`${b.name} set to ${st}`)
                  }}
                >
                  Mark {st.toLowerCase()}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5 text-sm text-muted-foreground">
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-3.5 shrink-0" /> {b.address}
          </p>
          <p className="flex items-center gap-2">
            <UserRound className="size-3.5" /> {b.manager || "No manager assigned"}
            {b.phone && (
              <>
                <span>·</span>
                <Phone className="size-3.5" /> {b.phone}
              </>
            )}
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            [s.rooms, "Rooms"],
            [s.staff, "Staff"],
            [s.today, "Today"],
            [formatINRCompact(s.revenue), "30d revenue"],
          ].map(([v, l]) => (
            <div key={l as string} className="rounded-lg bg-muted/50 py-2">
              <p className="font-semibold tabular-nums">{v}</p>
              <p className="text-[11px] text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </CardContent>
      <CardFooter className="justify-between">
        <span className="text-xs text-muted-foreground">{summariseHours(hoursOf(b))}</span>
        <Button size="sm" variant="outline" asChild>
          <Link href={`/super-admin/branches/${b.id}`}>Manage</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

export function BranchesModule() {
  const { branchList, roomList } = useBranch()
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<"all" | Branch["status"]>("all")
  const [editing, setEditing] = useState<Branch | undefined>()
  const [formOpen, setFormOpen] = useState(false)

  const q = query.trim().toLowerCase()
  const rows = branchList.filter(
    (b) => (status === "all" || b.status === status) && (!q || `${b.name} ${b.city} ${b.code} ${b.manager}`.toLowerCase().includes(q))
  )

  const openForm = (b?: Branch) => {
    setEditing(b)
    setFormOpen(true)
  }

  return (
    <>
      <PageHeader
        title="Branch management"
        description="Add branches, set opening hours, rooms, pricing and status. Every branch shares one patient database."
        actions={
          <Button onClick={() => openForm()}>
            <Plus /> Add branch
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branches" value={branchList.length} icon={Building} />
        <StatCard label="Active" value={branchList.filter((b) => b.status === "Active").length} icon={Building} tone="success" />
        <StatCard label="Onboarding" value={branchList.filter((b) => b.status === "Onboarding").length} icon={Building} tone="info" />
        <StatCard label="Rooms & OTs" value={roomList.length} icon={DoorOpen} tone="warning" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, city, code…" className="h-8 pl-8" />
        </div>
        <ToggleGroup type="single" variant="outline" size="sm" value={status} onValueChange={(v) => v && setStatus(v as typeof status)} className="ml-auto">
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          {STATUSES.map((s) => (
            <ToggleGroupItem key={s} value={s}>
              {s}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map((b) => (
          <BranchCard key={b.id} b={b} onEdit={() => openForm(b)} />
        ))}
        {!rows.length && <p className="text-sm text-muted-foreground">No branches match.</p>}
      </div>
      <BranchFormSheet branch={editing} open={formOpen} onOpenChange={setFormOpen} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------
function HoursEditor({ b }: { b: Branch }) {
  const { updateBranch } = useBranch()
  const [hours, setHours] = useState(() => hoursOf(b))
  const set = (day: string, patch: Partial<BranchHours>) => setHours((h) => h.map((x) => (x.day === day ? { ...x, ...patch } : x)))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Opening hours</CardTitle>
        <CardDescription>Online booking slots are generated inside these hours.</CardDescription>
        <CardAction>
          <Button
            size="sm"
            onClick={() => {
              updateBranch(b.id, { hours, openingHours: summariseHours(hours) })
              toast.success("Opening hours saved")
            }}
          >
            <Save /> Save
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2">
        {hours.map((h) => (
          <div key={h.day} className="flex flex-wrap items-center gap-3 rounded-lg border p-2.5">
            <Switch checked={!h.closed} onCheckedChange={(v) => set(h.day, { closed: !v })} aria-label={`${h.day} open`} />
            <span className="w-10 text-sm font-medium">{h.day}</span>
            {h.closed ? (
              <span className="text-sm text-muted-foreground">Closed</span>
            ) : (
              <>
                <Input type="time" value={h.open} onChange={(e) => set(h.day, { open: e.target.value })} className="h-8 w-32" aria-label={`${h.day} opens`} />
                <span className="text-muted-foreground">to</span>
                <Input type="time" value={h.close} onChange={(e) => set(h.day, { close: e.target.value })} className="h-8 w-32" aria-label={`${h.day} closes`} />
              </>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function RoomsTab({ b }: { b: Branch }) {
  const { roomList, addRoom, updateRoom, removeRoom } = useBranch()
  const rooms = roomList.filter((r) => r.branchId === b.id)
  const [name, setName] = useState("")
  const [type, setType] = useState<RoomType>("Procedure")
  const [equipment, setEquipment] = useState("")
  const duplicate = rooms.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rooms & OT</CardTitle>
        <CardDescription>Room type decides which procedures can be booked into it. A room is never double-booked.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Room</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Equipment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rooms.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell>{r.type}</TableCell>
                <TableCell className="max-w-64 truncate text-muted-foreground">{r.equipment || "—"}</TableCell>
                <TableCell>
                  <Select value={r.status} onValueChange={(v) => updateRoom(r.id, { status: v as Room["status"] })}>
                    <SelectTrigger size="sm" className="w-36">
                      <SelectValue>
                        <StatusBadge status={r.status} />
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ROOM_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${r.name}`}
                    onClick={() => {
                      removeRoom(r.id)
                      toast.success(`${r.name} removed`)
                    }}
                  >
                    <Trash2 />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!rooms.length && (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                  No rooms yet. Add the first one below.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <form
          className="grid gap-2 rounded-lg border border-dashed p-3 sm:grid-cols-[1fr_180px_1.4fr_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim() || duplicate) return
            addRoom({ name: name.trim(), type, equipment, branchId: b.id, status: "Available" })
            toast.success(`${name.trim()} added`)
            setName("")
            setEquipment("")
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Room name, e.g. Laser Suite 2" aria-label="Room name" aria-invalid={duplicate} />
          <Select value={type} onValueChange={(v) => setType(v as RoomType)}>
            <SelectTrigger className="w-full" aria-label="Room type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROOM_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input value={equipment} onChange={(e) => setEquipment(e.target.value)} placeholder="Equipment (optional)" aria-label="Equipment" />
          <Button type="submit" disabled={!name.trim() || duplicate}>
            <Plus /> Add room
          </Button>
          {duplicate && <p className="text-xs text-destructive sm:col-span-4">A room with this name already exists.</p>}
        </form>
      </CardContent>
    </Card>
  )
}

function StaffTab({ b }: { b: Branch }) {
  const rows = staff.filter((s) => s.branchId === b.id)
  const cols = useMemo<ColDef<Staff>[]>(
    () => [
      { field: "name", cellRenderer: PersonCell, minWidth: 220 },
      { field: "role", valueFormatter: (p) => ROLE_LABELS[p.value], maxWidth: 160 },
      { field: "speciality", minWidth: 200 },
      { headerName: "Timings", valueGetter: (p) => p.data && hoursSummary(p.data.hours).time },
      { field: "phone", minWidth: 150 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 130 },
    ],
    []
  )
  const counts = Object.entries(rows.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.role]: (acc[s.role] ?? 0) + 1 }), {}))
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {counts.map(([role, n]) => (
          <Badge key={role} variant="secondary">
            {n} {ROLE_LABELS[role]}
            {n > 1 ? "s" : ""}
          </Badge>
        ))}
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => toast.info("Pick staff to transfer or invite to this branch")}>
          <Users /> Assign staff
        </Button>
      </div>
      {rows.length ? (
        <DataGrid rowData={rows} columnDefs={cols} autoHeight hideSearch />
      ) : (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No staff assigned yet.</p>
      )}
    </div>
  )
}

interface PriceRow extends Procedure {
  branchPrice: number
  enabled: boolean
}

function EnabledCell(p: ICellRendererParams<PriceRow>) {
  return (
    <div className="flex h-full items-center">
      <Switch size="sm" checked={!!p.value} onCheckedChange={(v) => p.node.setDataValue("enabled", v)} aria-label={`Offer ${p.data?.name}`} />
    </div>
  )
}

function PricingTab({ b }: { b: Branch }) {
  const [rows] = useState<PriceRow[]>(() => procedures.filter((p) => p.active).map((p) => ({ ...p, branchPrice: p.price, enabled: true })))
  const cols = useMemo<ColDef<PriceRow>[]>(
    () => [
      { field: "name", headerName: "Procedure", minWidth: 260, cellClass: "font-medium" },
      { field: "category", maxWidth: 140 },
      { field: "price", headerName: "Group price", valueFormatter: inrFormatter, maxWidth: 150 },
      {
        field: "branchPrice",
        headerName: "Branch price ✎",
        editable: true,
        cellEditor: "agNumberCellEditor",
        cellEditorParams: { min: 0, precision: 0 },
        valueFormatter: inrFormatter,
        cellClass: (p) => (p.data && p.value !== p.data.price ? "font-semibold text-amber-600 dark:text-amber-400" : ""),
        maxWidth: 170,
      },
      {
        headerName: "Difference",
        valueGetter: (p) => (p.data ? p.data.branchPrice - p.data.price : 0),
        valueFormatter: (p) => (p.value === 0 ? "—" : `${p.value > 0 ? "+" : "−"}${inrFormatter({ ...p, value: Math.abs(p.value) })}`),
        maxWidth: 140,
      },
      { field: "enabled", headerName: "Offered", cellRenderer: EnabledCell, maxWidth: 110, filter: false },
    ],
    []
  )
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Prices default to the group price. Double-click a branch price to override it for {b.name}; switch off procedures this branch doesn&apos;t offer.
      </p>
      <DataGrid
        rowData={rows}
        columnDefs={cols}
        autoHeight
        hideSearch
        exportName={`pricing-${b.code}`}
        toolbar={
          <Button size="sm" onClick={() => toast.success("Branch pricing saved")}>
            <Save /> Save pricing
          </Button>
        }
        gridOptions={{ stopEditingWhenCellsLoseFocus: true }}
      />
    </div>
  )
}

function SettingsTab({ b }: { b: Branch }) {
  const { updateBranch } = useBranch()
  const [whatsapp, setWhatsapp] = useState(b.whatsappNumber ?? ORGANISATION.supportPhone)
  const [gstin, setGstin] = useState(b.gstin ?? ORGANISATION.gstin)
  const gstinValid = GSTIN_RE.test(gstin)
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Billing & messaging</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-gstin">GSTIN</Label>
            <Input id="set-gstin" value={gstin} maxLength={15} onChange={(e) => setGstin(e.target.value.toUpperCase())} aria-invalid={!gstinValid} />
            {!gstinValid && <p className="text-xs text-destructive">Invalid GSTIN format</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Invoice prefix</Label>
            <Input readOnly value={`INV/${b.code}/26-27/`} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-wa">WhatsApp sender number</Label>
            <Input id="set-wa" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            <p className="text-xs text-muted-foreground">Confirmations, bills and reminders for this branch are sent from this number.</p>
          </div>
        </CardContent>
        <CardFooter>
          <Button
            disabled={!gstinValid}
            onClick={() => {
              updateBranch(b.id, { gstin, whatsappNumber: whatsapp })
              toast.success("Branch settings saved")
            }}
          >
            <Save /> Save settings
          </Button>
        </CardFooter>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Branch status</CardTitle>
          <CardDescription>Controls whether this branch takes bookings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => {
                updateBranch(b.id, { status: s })
                toast.success(`${b.name} set to ${s}`)
              }}
              className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${b.status === s ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}
            >
              <span className={`mt-1 size-3 shrink-0 rounded-full border-2 ${b.status === s ? "border-primary bg-primary" : "border-muted-foreground/40"}`} />
              <span>
                <span className="block text-sm font-medium">{s}</span>
                <span className="text-xs text-muted-foreground">
                  {s === "Active" && "Open for walk-ins and online booking. Shown in the branch switcher."}
                  {s === "Onboarding" && "Being set up: staff and rooms can be added, no bookings yet."}
                  {s === "Inactive" && "Closed. Records stay available for reports and audit."}
                </span>
              </span>
            </button>
          ))}
          {b.status === "Inactive" && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>Bookings are disabled</AlertTitle>
              <AlertDescription>Upcoming appointments at this branch should be moved or cancelled.</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function BranchDetail({ id }: { id: string }) {
  const { branchList } = useBranch()
  const b = branchList.find((x) => x.id === id)
  const [editOpen, setEditOpen] = useState(false)
  const s = useBranchStats(id)

  if (!b) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">Branch not found.</p>
        <Button variant="outline" asChild>
          <Link href="/super-admin/branches">
            <ArrowLeft /> All branches
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="w-fit">
        <Link href="/super-admin/branches">
          <ArrowLeft /> All branches
        </Link>
      </Button>
      <PageHeader
        title={`${b.name}, ${b.city}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono">
              {b.code}
            </Badge>
            <StatusBadge status={b.status} />
            <span>{b.address}</span>
          </span>
        }
        actions={
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil /> Edit details
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue (30 days)" value={formatINRCompact(s.revenue)} icon={IndianRupee} tone="success" />
        <StatCard label="Appointments today" value={s.today} icon={CalendarDays} />
        <StatCard label="Staff" value={s.staff} icon={Users} tone="info" hint={`${s.doctors} doctors`} />
        <StatCard label="Rooms & OTs" value={s.rooms} icon={DoorOpen} tone="warning" />
      </div>
      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview & hours</TabsTrigger>
          <TabsTrigger value="rooms">Rooms & OT ({s.rooms})</TabsTrigger>
          <TabsTrigger value="staff">Staff ({s.staff})</TabsTrigger>
          <TabsTrigger value="pricing">Procedures & pricing</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-2 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          <Card>
            <CardHeader>
              <CardTitle>Contact & details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                [MapPin, b.address],
                [Phone, b.phone || "—"],
                [Mail, b.email ?? `${b.code.toLowerCase()}@skinfinityderma.in`],
                [UserRound, b.manager ? `Manager: ${b.manager}` : "No manager assigned"],
                [MessageCircle, `WhatsApp: ${b.whatsappNumber ?? ORGANISATION.supportPhone}`],
                [Building, `GSTIN ${b.gstin ?? ORGANISATION.gstin}`],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof MapPin
                return (
                  <p key={i} className="flex items-start gap-2.5 text-muted-foreground">
                    <I className="mt-0.5 size-4 shrink-0" /> <span className="text-foreground">{text as string}</span>
                  </p>
                )
              })}
            </CardContent>
          </Card>
          <HoursEditor key={b.id} b={b} />
        </TabsContent>
        <TabsContent value="rooms" className="mt-2">
          <RoomsTab b={b} />
        </TabsContent>
        <TabsContent value="staff" className="mt-2">
          <StaffTab b={b} />
        </TabsContent>
        <TabsContent value="pricing" className="mt-2">
          <PricingTab b={b} />
        </TabsContent>
        <TabsContent value="settings" className="mt-2">
          <SettingsTab key={b.id} b={b} />
        </TabsContent>
      </Tabs>
      <BranchFormSheet branch={b} open={editOpen} onOpenChange={setEditOpen} />
    </>
  )
}
