"use client"

import { useMemo, useState } from "react"
import { TextInput } from "@mantine/core"
import { Building, MapPinned, CalendarDays, CircleCheck, CircleDashed, Clock, DoorOpen, Hammer, IndianRupee, LayoutGrid, Pencil, Plus, Power, Search, Users } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { useCurrentUser } from "@/components/current-user"
import { HoursEditor } from "@/components/hours-editor"
import { BranchDialog, StatusDialog, useMissing } from "@/components/modules/super-admin/branch-dialogs"
import { RoomsTab, StaffTab, TreatmentsTab } from "@/components/modules/super-admin/branch-tabs"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useClinicRecords } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { BigButton, OneScreen, Pane, SaveBar, Segments, StatStrip, TONES, useDrafts, type Stat } from "@/components/workbench"
import { addDays, ORGANISATION, sumInvoices, TODAY, ZONES } from "@/lib/data"
import { formatINRCompact } from "@/lib/format"
import { placeText } from "@/lib/place"
import { hoursLines, hoursProblem, shiftText } from "@/lib/schedule"
import type { Branch, Zone } from "@/lib/types"
import { cn } from "@/lib/utils"

type Show = "all" | Branch["status"]
type Tab = "overview" | "hours" | "rooms" | "staff" | "prices"

function useBranchStats(id: string) {
  const { roomList } = useBranch()
  const { staff } = useClinicSetup()
  const { invoices } = useClinicRecords()
  const { appointments } = useAppointments()
  return useMemo(
    () => ({
      rooms: roomList.filter((r) => r.branchId === id).length,
      staff: staff.filter((s) => s.branchId === id && s.role !== "super_admin").length,
      today: appointments.filter((a) => a.branchId === id && a.date === TODAY && !["Cancelled", "No Show"].includes(a.status)).length,
      revenue: sumInvoices(invoices.filter((i) => i.branchId === id && i.date >= addDays(TODAY, -29))).collected,
    }),
    [id, roomList, staff, invoices, appointments]
  )
}

function BranchRow({ b, current, dirty, onOpen, onSwitch }: { b: Branch; current: boolean; dirty: boolean; onOpen: () => void; onSwitch: () => void }) {
  const { today, revenue } = useBranchStats(b.id)
  return (
    <li className={cn("flex items-center gap-2 rounded-xl border border-transparent pr-2.5 hover:bg-muted", current && "border-primary/40 bg-primary/10 hover:bg-primary/10")}>
      <button type="button" aria-current={current || undefined} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 text-left text-[13px]! outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg font-mono text-xs font-semibold", b.status === "Active" ? TONES.blue : "bg-muted text-muted-foreground")}>{b.code}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {b.name}
            {dirty && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="ml-1.5 inline-block size-2 rounded-full bg-amber-500" />}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{b.city}</span>
          <span className={cn("block truncate text-xs", b.status === "Onboarding" ? "font-medium text-sky-700" : "text-muted-foreground")}>{b.status === "Active" ? `${today} today · ${formatINRCompact(revenue)} in 30 days` : b.status === "Onboarding" ? "Being set up" : "Inactive"}</span>
        </span>
      </button>
      <Switch size="sm" checked={b.status === "Active"} aria-label={`${b.name} is active`} title={b.status === "Active" ? "Active. Click to deactivate." : "Click to activate"} onCheckedChange={onSwitch} />
    </li>
  )
}

function Overview({ b, onTab }: { b: Branch; onTab: (tab: Tab) => void }) {
  const stats = useBranchStats(b.id)
  const steps = [{ tab: "hours" as const, label: "Check the opening hours", done: b.hours.some(Boolean) }, ...useMissing(b.id)]
  const tiles = [
    { label: "Collected in 30 days", value: formatINRCompact(stats.revenue), icon: IndianRupee, tone: "emerald" as const },
    { label: "Appointments today", value: stats.today, icon: CalendarDays, tone: "blue" as const },
    { label: "Staff", value: stats.staff, icon: Users, tone: "sky" as const },
    { label: "Rooms", value: stats.rooms, icon: DoorOpen, tone: "amber" as const },
  ]
  const details = [
    ["Address", b.address],
    ["City", [b.city, b.zone && `${b.zone} zone`].filter(Boolean).join(" · ")],
    ["Map location", b.place ? placeText(b.place) : "Not added: clinic photos can come from anywhere"],
    ["In charge", b.inCharge || "Not chosen yet"],
    ["Phone", b.phone || "Not added"],
    ["Email", b.email ?? "Not added"],
    ["WhatsApp", b.whatsappNumber ?? `${ORGANISATION.supportPhone} (company number)`],
    ["GSTIN", b.gstin ?? `${ORGANISATION.gstin} (company GSTIN)`],
    ["Bill numbers", `INV/${b.code}/26-27/…`],
  ]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="flex items-center gap-2.5 rounded-xl border p-2.5">
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONES[tone])}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-base leading-tight font-semibold tabular-nums">{value}</p>
              <p className="truncate text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-3 xl:grid-cols-[1.5fr_1fr]">
        <dl className="divide-y rounded-xl border text-[13px]">
          {details.map(([label, value]) => (
            <div key={label} className="flex gap-3 px-3 py-2">
              <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 flex-1 break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-3 text-[13px]">
          {b.status !== "Active" && (
            <section className="rounded-xl border border-sky-600/30 bg-sky-500/5 p-3">
              <h3 className="mb-1.5 font-medium">Before you activate it</h3>
              <ul>
                {steps.map(({ tab, label, done }) => (
                  <li key={tab}>
                    <button type="button" onClick={() => onTab(tab)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-[13px]! outline-none hover:bg-sky-500/10 focus-visible:ring-2 focus-visible:ring-ring">
                      {done ? <CircleCheck className="size-4 shrink-0 text-emerald-600" /> : <CircleDashed className="size-4 shrink-0 text-muted-foreground" />}
                      <span className={cn(done && "text-muted-foreground")}>{label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="rounded-xl border p-3">
            <h3 className="mb-1.5 flex items-center gap-1.5 font-medium">
              <Clock className="size-4 text-primary" /> Opening hours
            </h3>
            {hoursLines(b.hours).map(({ days, shift }) => (
              <p key={days} className="flex justify-between gap-3 py-0.5">
                <span className="text-muted-foreground">{days}</span> {shiftText(shift)}
              </p>
            ))}
            <Button variant="outline" size="sm" className="mt-2 text-[13px]!" onClick={() => onTab("hours")}>
              Change timings
            </Button>
          </section>
        </div>
      </div>
    </div>
  )
}

export function BranchesModule() {
  const { branchList, updateBranch } = useBranch()
  // Our company adds the first branch of a clinic. The clinic's super admin can add more.
  const canAdd = useCurrentUser().role === "super_admin"
  const [show, setShow] = useState<Show>("all")
  const [search, setSearch] = useState("")
  const [id, setId] = useState(branchList[0].id)
  const [tab, setTab] = useState<Tab>("overview")
  const [dialog, setDialog] = useState<{ form?: Branch | "new"; zone?: Zone; status?: Branch } | null>(null)
  // Only timings wait for a save; the other tabs save as you go.
  const hours = useDrafts(useMemo(() => branchList.map(({ id, hours }) => ({ id, hours })), [branchList]))

  const words = search.trim().toLowerCase()
  const shown = branchList.filter((b) => (show === "all" || b.status === show) && (!words || `${b.name} ${b.city} ${b.code} ${b.inCharge} ${b.zone} zone`.toLowerCase().includes(words)))
  // Every zone shows, so a branch can be added to an empty one. While looking for something, only those with a match.
  const looking = show !== "all" || !!words
  const zones = [...ZONES, undefined].map((zone) => ({ zone, own: shown.filter((x) => x.zone === zone) })).filter((z) => z.own.length || (z.zone && !looking))
  const b = branchList.find((x) => x.id === id) ?? branchList[0]
  const draft = hours.list.find((h) => h.id === b.id)!.hours
  const count = (status: Branch["status"]) => branchList.filter((x) => x.status === status).length

  const stats: Stat<Show>[] = [
    { id: "all", label: "All branches", hint: "Every branch of the clinic", icon: LayoutGrid, tone: "blue", value: branchList.length },
    { id: "Active", label: "Active", hint: "Open for bookings", icon: CircleCheck, tone: "emerald", value: count("Active") },
    { id: "Onboarding", label: "Being set up", hint: "New branches that do not take bookings yet", icon: Hammer, tone: "sky", value: count("Onboarding") },
    { id: "Inactive", label: "Inactive", hint: "Closed for bookings. Old records stay.", icon: Power, tone: "rose", value: count("Inactive") },
  ]
  const tabs: { value: Tab; label: string }[] = [
    { value: "overview", label: "Overview" },
    { value: "hours", label: "Timings" },
    { value: "rooms", label: "Rooms" },
    { value: "staff", label: "Staff" },
    { value: "prices", label: "Treatments" },
  ]

  return (
    <OneScreen title="Branches">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" stats={stats} value={show} onChange={setShow} />
        {canAdd && (
          <BigButton main icon={Plus} onClick={() => setDialog({ form: "new" })}>
            Add branch
          </BigButton>
        )}
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[20rem_1fr]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs max-lg:max-h-96">
          <div className="border-b p-2">
            <TextInput size="sm" aria-label="Search branches" placeholder="Search name, city or zone…" leftSection={<Search className="size-4" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {zones.map(({ zone, own }) => (
              <section key={zone ?? "none"} aria-label={zone ? `${zone} zone` : "No zone"}>
                <header className="sticky top-0 z-10 flex h-9 items-center gap-2 border-b bg-muted pr-2 pl-3">
                  <MapPinned className="size-4 text-primary" aria-hidden />
                  <h2 className="flex-1 text-[13px] font-semibold">
                    {zone ? `${zone} zone` : "No zone yet"} <span className="font-normal text-muted-foreground">· {own.length === 1 ? "1 branch" : `${own.length} branches`}</span>
                  </h2>
                  {zone && canAdd && (
                    <Button variant="ghost" size="icon-xs" className="text-primary hover:bg-primary/10" title={`Add a branch in the ${zone} zone`} aria-label={`Add a branch in the ${zone} zone`} onClick={() => setDialog({ form: "new", zone })}>
                      <Plus />
                    </Button>
                  )}
                </header>
                <ul className="space-y-1 p-2">
                  {own.map((x) => (
                    <BranchRow key={x.id} b={x} current={x.id === b.id} dirty={hours.isDirty(x.id)} onOpen={() => setId(x.id)} onSwitch={() => setDialog({ status: x })} />
                  ))}
                  {!own.length && <li className="px-2 py-1.5 text-[13px] text-muted-foreground">No branches yet</li>}
                </ul>
              </section>
            ))}
            {!zones.length && <p className="p-6 text-center text-[13px] text-muted-foreground">No branches here.</p>}
          </div>
        </section>

        <Pane
          icon={Building}
          title={
            <span className="flex items-center gap-2">
              {b.name} <StatusBadge status={b.status === "Onboarding" ? "Being set up" : b.status} />
            </span>
          }
          note={b.address}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setDialog({ form: b })}>
                <Pencil /> Edit
              </Button>
              <Button variant={b.status === "Active" ? "outline" : "default"} size="sm" className="text-[13px]!" onClick={() => setDialog({ status: b })}>
                <Power /> {b.status === "Active" ? "Deactivate" : "Activate"}
              </Button>
            </div>
          }
          bodyClassName="flex flex-col gap-3"
          footer={
            tab === "hours" && (
              <SaveBar
                dirty={hours.isDirty(b.id)}
                problem={hoursProblem(draft)}
                idle="Outside these hours, booking shows a warning"
                onDiscard={() => hours.drop(b.id)}
                onSave={() => {
                  updateBranch(b.id, { hours: draft })
                  hours.drop(b.id)
                  toast.success("Timings saved", { description: b.name })
                }}
              />
            )
          }
        >
          <Segments label="Part of the branch" className="max-w-full overflow-x-auto" options={tabs} value={tab} onChange={setTab} />
          <div className="min-h-0 flex-1">
            {tab === "overview" && <Overview b={b} onTab={setTab} />}
            {tab === "hours" && <HoursEditor place value={draft} onChange={(next) => hours.edit({ id: b.id, hours: next })} />}
            {tab === "rooms" && <RoomsTab key={b.id} b={b} />}
            {tab === "staff" && <StaffTab key={b.id} b={b} />}
            {tab === "prices" && <TreatmentsTab key={b.id} b={b} />}
          </div>
        </Pane>
      </div>

      {dialog?.form && (
        <BranchDialog
          branch={dialog.form === "new" ? undefined : dialog.form}
          zone={dialog.zone}
          onClose={() => setDialog(null)}
          onAdded={(created) => {
            setId(created.id)
            setTab("overview")
            setShow("all")
            setSearch("")
          }}
        />
      )}
      {dialog?.status && <StatusDialog branch={dialog.status} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
