"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { TextInput } from "@mantine/core"
import { Building, CircleCheck, CircleDashed, Clock, DoorOpen, Hammer, LayoutGrid, MapPinned, Pencil, Plus, Power, Search, Sparkles, Users } from "lucide-react"
import { useCurrentUser } from "@/components/current-user"
import { HoursEditor } from "@/components/hours-editor"
import { BranchDialog, StatusDialog, ZONES } from "@/components/modules/super-admin/branch-dialogs"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, Pane, SaveBar, Segments, StatStrip, TONES, useDrafts, type Stat } from "@/components/workbench"
import { act } from "@/lib/act"
import { api } from "@/lib/api/client"
import type { Branch } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, change, roomList, staffList, treatmentList } from "@/lib/clinic-data"
import { placeText } from "@/lib/place"
import { hoursLines, hoursProblem, shiftText } from "@/lib/schedule"
import { hoursOfWeek, showMobile, weekOfHours } from "@/lib/staff"
import { cn } from "@/lib/utils"

type Show = "all" | Branch["status"]
type Tab = "overview" | "hours"

/** How much of the clinic is in a branch. */
interface Inside {
  rooms: number
  staff: number
  doctors: number
  treatments: number
}
const NONE: never[] = []

function BranchRow({ b, inside, current, dirty, onOpen, onSwitch }: { b: Branch; inside: Inside; current: boolean; dirty: boolean; onOpen: () => void; onSwitch: () => void }) {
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
          <span className={cn("block truncate text-xs", b.status === "Onboarding" ? "font-medium text-sky-700" : "text-muted-foreground")}>{b.status === "Active" ? `${inside.staff} staff · ${inside.treatments} treatments` : b.status === "Onboarding" ? "Being set up" : "Inactive"}</span>
        </span>
      </button>
      <Switch size="sm" checked={b.status === "Active"} aria-label={`${b.name} is active`} title={b.status === "Active" ? "Active. Click to deactivate." : "Click to activate"} onCheckedChange={onSwitch} />
    </li>
  )
}

/** What a branch still needs before patients can be seen there. */
const stepsOf = (b: Branch, inside: Inside) => [
  { href: null, label: "Set the opening hours", done: b.hours.length > 0 },
  { href: "/super-admin/rooms", label: "Add at least one room", done: inside.rooms > 0 },
  { href: "/super-admin/staff", label: "Add at least one doctor", done: inside.doctors > 0 },
  { href: "/super-admin/treatments", label: "Add at least one treatment", done: inside.treatments > 0 },
]

function Overview({ b, inside, onHours }: { b: Branch; inside: Inside; onHours: () => void }) {
  const tiles = [
    { label: "Rooms", value: inside.rooms, icon: DoorOpen, tone: "amber" as const, href: "/super-admin/rooms" },
    { label: "Staff", value: inside.staff, icon: Users, tone: "sky" as const, href: "/super-admin/staff" },
    { label: "Treatments", value: inside.treatments, icon: Sparkles, tone: "emerald" as const, href: "/super-admin/treatments" },
  ]
  const details = [
    ["Address", b.address || "Not added"],
    ["City", [b.city, b.zone && `${b.zone} zone`].filter(Boolean).join(" · ") || "Not added"],
    ["Map location", b.latitude != null && b.longitude != null ? placeText({ lat: b.latitude, lng: b.longitude }) : "Not added: clinic photos can come from anywhere"],
    ["In charge", b.inCharge || "Not chosen yet"],
    ["Phone", showMobile(b.phone) || "Not added"],
    ["Email", b.email || "Not added"],
    ["WhatsApp", showMobile(b.whatsappNumber) || "Not added"],
    ["GSTIN", b.gstin || "Not added"],
    ["Short code", `${b.code}, used in bill numbers`],
  ]
  const step = "flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-left text-[13px]! outline-none hover:bg-sky-500/10 focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3">
        {tiles.map(({ label, value, icon: Icon, tone, href }) => (
          <Link key={label} href={href} className="flex items-center gap-2.5 rounded-xl border p-2.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONES[tone])}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-base leading-tight font-semibold tabular-nums">{value}</p>
              <p className="truncate text-xs text-muted-foreground">{label}</p>
            </div>
          </Link>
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
                {stepsOf(b, inside).map(({ href, label, done }) => {
                  const body = (
                    <>
                      {done ? <CircleCheck className="size-4 shrink-0 text-emerald-600" /> : <CircleDashed className="size-4 shrink-0 text-muted-foreground" />}
                      <span className={cn(done && "text-muted-foreground")}>{label}</span>
                    </>
                  )
                  return (
                    <li key={label}>
                      {href ? (
                        <Link href={href} className={step}>
                          {body}
                        </Link>
                      ) : (
                        <button type="button" onClick={onHours} className={step}>
                          {body}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          <section className="rounded-xl border p-3">
            <h3 className="mb-1.5 flex items-center gap-1.5 font-medium">
              <Clock className="size-4 text-primary" /> Opening hours
            </h3>
            {!b.hours.length && <p className="text-muted-foreground">Not set yet</p>}
            {hoursLines(hoursOf(b)).map(({ days, shift }) => (
              <p key={days} className="flex justify-between gap-3 py-0.5">
                <span className="text-muted-foreground">{days}</span> {shiftText(shift)}
              </p>
            ))}
            <Button variant="outline" size="sm" className="mt-2 text-[13px]!" onClick={onHours}>
              Change timings
            </Button>
          </section>
        </div>
      </div>
    </div>
  )
}

const hoursOf = (b: Branch) => weekOfHours(b.hours.map((h) => ({ ...h, mode: "Clinic" })))

export function BranchesModule() {
  const branchesNow = useShared(branchList)
  const roomsNow = useShared(roomList)
  const staffNow = useShared(staffList)
  const treatmentsNow = useShared(treatmentList)
  const branches = branchesNow.data ?? NONE
  // Our company adds the first branch of a clinic. The clinic's super admin can add more.
  const canAdd = useCurrentUser().role === "super_admin"
  const [show, setShow] = useState<Show>("all")
  const [search, setSearch] = useState("")
  const [id, setId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>("overview")
  const [dialog, setDialog] = useState<{ form?: Branch | "new"; zone?: string; status?: Branch } | null>(null)
  const hours = useDrafts(useMemo(() => branches.map((b) => ({ id: b.id, hours: hoursOf(b) })), [branches]))

  const waiting = [branchesNow, roomsNow, staffNow, treatmentsNow]
  if (!branches.length || waiting.some((w) => !w.data))
    return <Unready title="Branches" problem={waiting.find((w) => w.problem)?.problem} retry={() => [branchList, roomList, staffList, treatmentList].forEach((list) => void list.reload())} />
  const staff = staffNow.data ?? NONE
  const insideOf = ({ id }: Branch): Inside => {
    const people = staff.filter((s) => s.status !== "Left" && s.branchIds.includes(id))
    const has = (x: { branchIds: string[] }) => x.branchIds.includes(id)
    return { rooms: (roomsNow.data ?? NONE).reduce((sum, r) => sum + (r.branches.find((x) => x.branchId === id)?.count ?? 0), 0), staff: people.length, doctors: people.filter((s) => s.kind === "Doctor").length, treatments: (treatmentsNow.data ?? NONE).filter(has).length }
  }

  const words = search.trim().toLowerCase()
  const shown = branches.filter((b) => (show === "all" || b.status === show) && (!words || `${b.name} ${b.city} ${b.code} ${b.inCharge} ${b.zone} zone`.toLowerCase().includes(words)))
  // Every zone shows, so a branch can be added to an empty one. While looking for something, only those with a match.
  const looking = show !== "all" || !!words
  const zones = [...new Set([...ZONES, ...branches.flatMap((x) => x.zone ?? [])]), null].map((zone) => ({ zone, own: shown.filter((x) => x.zone === zone) })).filter((z) => z.own.length || (z.zone && !looking))
  const b = branches.find((x) => x.id === id) ?? branches[0]
  const draft = hours.list.find((h) => h.id === b.id)!.hours
  const count = (status: Branch["status"]) => branches.filter((x) => x.status === status).length

  const stats: Stat<Show>[] = [
    { id: "all", label: "All branches", hint: "Every branch of the clinic", icon: LayoutGrid, tone: "blue", value: branches.length },
    { id: "Active", label: "Active", hint: "Open for bookings", icon: CircleCheck, tone: "emerald", value: count("Active") },
    { id: "Onboarding", label: "Being set up", hint: "New branches that do not take bookings yet", icon: Hammer, tone: "sky", value: count("Onboarding") },
    { id: "Inactive", label: "Inactive", hint: "Closed for bookings. Old records stay.", icon: Power, tone: "rose", value: count("Inactive") },
  ]
  const tabs: { value: Tab; label: string }[] = [
    { value: "overview", label: "Overview" },
    { value: "hours", label: "Timings" },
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
                    <BranchRow key={x.id} b={x} inside={insideOf(x)} current={x.id === b.id} dirty={hours.isDirty(x.id)} onOpen={() => setId(x.id)} onSwitch={() => setDialog({ status: x })} />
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
          note={b.address || undefined}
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
                  const timings = hoursOfWeek(draft).map(({ weekday, startsAt, endsAt }) => ({ weekday, startsAt, endsAt }))
                  void act(change(api.branches.setTimings({ id: b.id, timingsRequest: { hours: timings } }), branchList).then(() => hours.drop(b.id)), "Timings saved", b.name)
                }}
              />
            )
          }
        >
          <Segments label="Part of the branch" className="max-w-full overflow-x-auto" options={tabs} value={tab} onChange={setTab} />
          <div className="min-h-0 flex-1">
            {tab === "overview" && <Overview b={b} inside={insideOf(b)} onHours={() => setTab("hours")} />}
            {tab === "hours" && <HoursEditor place value={draft} onChange={(next) => hours.edit({ id: b.id, hours: next })} />}
          </div>
        </Pane>
      </div>

      {dialog?.form && (
        <BranchDialog
          branch={dialog.form === "new" ? undefined : dialog.form}
          zone={dialog.zone}
          branches={branches}
          staff={staff}
          onClose={() => setDialog(null)}
          onAdded={(created) => {
            setId(created)
            setTab("overview")
            setShow("all")
            setSearch("")
          }}
        />
      )}
      {dialog?.status && <StatusDialog branch={dialog.status} branches={branches} missing={stepsOf(dialog.status, insideOf(dialog.status)).filter((s) => !s.done).map((s) => s.label)} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
