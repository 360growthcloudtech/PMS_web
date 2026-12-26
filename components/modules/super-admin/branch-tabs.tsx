"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { Select } from "@mantine/core"
import { ArrowRightLeft, Pencil, Plus, Trash2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { inrFormatter } from "@/components/grid-cells"
import { ProcedureDialog } from "@/components/modules/admin/procedure-dialog"
import { AddTreatmentDialog, isComing, MoveStaffDialog, RoomDialog, visits } from "@/components/modules/super-admin/branch-dialogs"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { getBranch } from "@/lib/data"
import { formatINR, initials, ROLE_LABELS } from "@/lib/format"
import { roomStatusNow } from "@/lib/rooms"
import { hoursSummary } from "@/lib/schedule"
import type { Branch, Procedure, Room } from "@/lib/types"
import { cn } from "@/lib/utils"

const NOW_DOT = { free: "bg-emerald-500", busy: "bg-rose-500", cleaning: "bg-amber-500", maintenance: "bg-slate-400" }
/** "Occupied" is not chosen by hand: it follows the bookings. */
const ROOM_STATUS = [
  { value: "Available", label: "In use" },
  { value: "Cleaning", label: "Cleaning" },
  { value: "Maintenance", label: "Under repair" },
]

function TabHead({ children, action, icon: Icon, onAction }: { children: React.ReactNode; action: string; icon: typeof Plus; onAction: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="min-w-0 flex-1 text-[13px] text-muted-foreground">{children}</p>
      <Button size="sm" className="text-[13px]!" onClick={onAction}>
        <Icon /> {action}
      </Button>
    </div>
  )
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-dashed p-8 text-center text-[13px] text-muted-foreground">{children}</p>

export function RoomsTab({ b }: { b: Branch }) {
  const { roomList, updateRoom, removeRoom } = useBranch()
  const { appointments } = useAppointments()
  const [dialog, setDialog] = useState<{ room?: Room } | null>(null)
  const rooms = roomList.filter((r) => r.branchId === b.id)
  const comingIn = (id: string) => appointments.filter((a) => a.roomId === id && isComing(a)).length

  const remove = (r: Room) => {
    const coming = comingIn(r.id)
    if (coming) return toast.error(`${r.name} cannot be removed`, { description: `It has ${visits(coming)}. Move them to another room first.` })
    toast.success(`${r.name} removed`, { action: { label: "Undo", onClick: removeRoom(r.id) } })
  }

  return (
    <div className="space-y-3">
      <TabHead action="Add room" icon={Plus} onAction={() => setDialog({})}>
        The type of a room decides which treatments can be booked in it.
      </TabHead>
      {rooms.length ? (
        <ul className="grid gap-2 xl:grid-cols-2">
          {rooms.map((r) => {
            const now = roomStatusNow(r, appointments)
            return (
              <li key={r.id} className="space-y-2 rounded-xl border p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{r.name}</p>
                    <p className="truncate text-xs text-muted-foreground" title={r.equipment || undefined}>
                      {[r.type, r.equipment].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} title="Edit" onClick={() => setDialog({ room: r })}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${r.name}`} title="Remove" onClick={() => remove(r)}>
                    <Trash2 />
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                    <span className={cn("size-2 shrink-0 rounded-full", NOW_DOT[now.state])} />
                    <span className="truncate">Now: {now.state === "busy" ? `busy ${now.label.toLowerCase()}` : now.label.toLowerCase()}</span>
                  </span>
                  <Select
                    size="xs"
                    className="w-34"
                    aria-label={`Status of ${r.name}`}
                    allowDeselect={false}
                    data={ROOM_STATUS}
                    value={r.status === "Occupied" ? "Available" : r.status}
                    onChange={(v) => {
                      if (!v) return
                      updateRoom(r.id, { status: v as Room["status"] })
                      const coming = v === "Maintenance" ? comingIn(r.id) : 0
                      toast.success(`${r.name}: ${ROOM_STATUS.find((s) => s.value === v)!.label.toLowerCase()}`, { description: coming ? `It still has ${visits(coming)}. Move them to another room.` : undefined })
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>No rooms yet. Add the first one.</Empty>
      )}
      {dialog && <RoomDialog branchId={b.id} room={dialog.room} onClose={() => setDialog(null)} />}
    </div>
  )
}

export function StaffTab({ b }: { b: Branch }) {
  const { staff } = useClinicSetup()
  const [dialog, setDialog] = useState<{ staffId?: string } | null>(null)
  const people = staff.filter((s) => s.branchId === b.id && s.role !== "super_admin")
  return (
    <div className="space-y-3">
      <TabHead action="Bring staff here" icon={UserPlus} onAction={() => setDialog({})}>
        To add someone new to the clinic, go to Utility, Practice staff.
      </TabHead>
      {people.length ? (
        <ul className="grid gap-2 xl:grid-cols-2">
          {people.map((s) => {
            const { days, time } = hoursSummary(s.hours)
            return (
              <li key={s.id} className="flex items-center gap-2.5 rounded-xl border p-2.5 text-[13px]">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">{initials(s.name.replace(/^Dr\. /, ""))}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{[ROLE_LABELS[s.role], s.speciality].filter(Boolean).join(" · ")}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {days}, {time}
                  </p>
                </div>
                {s.status !== "Active" && <StatusBadge status={s.status} />}
                <Button variant="ghost" size="icon-sm" aria-label={`Move ${s.name} to another branch`} title="Move to another branch" onClick={() => setDialog({ staffId: s.id })}>
                  <ArrowRightLeft />
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>Nobody works here yet. Bring people from another branch.</Empty>
      )}
      {dialog && <MoveStaffDialog branchId={b.id} staffId={dialog.staffId} onClose={() => setDialog(null)} />}
    </div>
  )
}

type PriceRow = Procedure & { here: number }
const PRICE_GRID: GridOptions<PriceRow> = {
  rowHeight: 42,
  headerHeight: 36,
  tooltipShowDelay: 300,
  singleClickEdit: true,
  stopEditingWhenCellsLoseFocus: true,
  getRowId: (p) => p.data.id,
  defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 100, cellStyle: { lineHeight: "40px" } },
}

/** The treatments done at this branch, with their price here. */
export function TreatmentsTab({ b }: { b: Branch }) {
  const { updateBranch } = useBranch()
  const { procedures } = useClinicSetup()
  const { appointments } = useAppointments()
  const [adding, setAdding] = useState<"list" | "new" | null>(null)
  const active = useMemo(() => procedures.filter((p) => p.active), [procedures])
  const rows = useMemo(() => active.filter((p) => !b.notOffered?.includes(p.id)).map((p) => ({ ...p, here: b.prices?.[p.id] ?? p.price })), [active, b])
  const cols = useMemo<ColDef<PriceRow>[]>(
    () => [
      { field: "name", headerName: "Treatment", minWidth: 200, flex: 2, cellClass: "font-medium" },
      { field: "category", headerName: "Category" },
      { field: "price", headerName: "Usual price", valueFormatter: inrFormatter },
      {
        field: "here",
        headerName: "Price here",
        headerTooltip: "Before tax. Click a price to change it.",
        editable: true,
        cellEditor: "agNumberCellEditor",
        cellEditorParams: { min: 1, precision: 0 },
        valueFormatter: inrFormatter,
        cellClass: (p) => (p.data && p.value !== p.data.price ? "font-semibold text-amber-700" : ""),
        valueSetter: ({ data, newValue }) => {
          const price = Number(newValue)
          if (!(price >= 1) || price === data.here) return false
          // The usual price needs no entry, so it keeps following the catalog.
          const others = Object.fromEntries(Object.entries(getBranch(b.id)?.prices ?? {}).filter(([id]) => id !== data.id))
          updateBranch(b.id, { prices: price === data.price ? others : { ...others, [data.id]: price } })
          toast.success(`${data.name}: ${formatINR(price)} at ${b.name}`)
          return false
        },
      },
      {
        colId: "remove",
        headerName: "",
        sortable: false,
        maxWidth: 60,
        minWidth: 60,
        cellRenderer: ({ data }: ICellRendererParams<PriceRow>) =>
          data && (
            <div className="flex h-full items-center">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${data.name} from this branch`}
                onClick={() => {
                  const coming = appointments.filter((a) => isComing(a) && a.branchId === b.id && a.procedureId === data.id).length
                  // Read fresh: the row may be older than the last change.
                  updateBranch(b.id, { notOffered: [...(getBranch(b.id)?.notOffered ?? []), data.id] })
                  toast.success(`${data.name} removed from ${b.name}`, {
                    description: coming ? `${visits(coming)} will stay in the calendar.` : "Other branches keep it.",
                    action: { label: "Undo", onClick: () => updateBranch(b.id, { notOffered: getBranch(b.id)?.notOffered?.filter((id) => id !== data.id) }) },
                  })
                }}
              >
                <Trash2 />
              </Button>
            </div>
          ),
      },
    ],
    [b, updateBranch, appointments]
  )
  return (
    <>
      <DataGrid
        fill
        className="h-full"
        gridOptions={PRICE_GRID}
        rowData={rows}
        columnDefs={cols}
        exportName={`treatments-${b.code.toLowerCase()}`}
        searchPlaceholder="Search treatment…"
        toolbar={
          <Button size="sm" className="text-[13px]!" onClick={() => setAdding("list")}>
            <Plus /> Add treatment
          </Button>
        }
      />
      {adding === "list" && <AddTreatmentDialog b={b} onNew={() => setAdding("new")} onClose={() => setAdding(null)} />}
      {adding === "new" && <ProcedureDialog branch={b} onClose={() => setAdding(null)} />}
    </>
  )
}
