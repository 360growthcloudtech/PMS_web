"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Select, TextInput } from "@mantine/core"
import { Building, Eye, MapPinned, Pencil, Plus, Power, Search, UserCog, Users } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { AccessMatrix } from "@/components/modules/user-management/access-matrix"
import { emailInUse, UserDialog } from "@/components/modules/user-management/user-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { saveStaff, useClinicSetup } from "@/components/use-clinic-setup"
import { saveSetup, setupOf, useClinicUsers, useRoleName } from "@/components/use-clinic-users"
import { BigButton, OneScreen, Pane, SaveBar, StatStrip, useDrafts } from "@/components/workbench"
import { ZONES } from "@/lib/data"
import { initials } from "@/lib/format"
import { HOME, type UserPlace, type UserSetup } from "@/lib/user-access"
import { signIn } from "@/lib/session"
import type { Branch, Staff, Zone } from "@/lib/types"
import { cn } from "@/lib/utils"

const covers = ({ zones, branchIds }: UserPlace, b: Branch) => (!!b.zone && zones.includes(b.zone)) || branchIds.includes(b.id)
type Draft = UserSetup & { id: string }

function Row({ person, current, dirty, role, note, onOpen }: { person: Staff; current: boolean; dirty: boolean; role: string; note: string; onOpen: () => void }) {
  return (
    <li>
      <button type="button" aria-current={current || undefined} onClick={onOpen} className={cn("flex w-full items-center gap-2.5 rounded-xl border border-transparent p-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", current && "border-primary/40 bg-primary/10 hover:bg-primary/10", person.status === "Inactive" && "opacity-60")}>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-semibold text-primary">{initials(person.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {person.name}
            {dirty && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="ml-1.5 inline-block size-2 rounded-full bg-amber-500" />}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{note}</span>
          <span className="block truncate text-xs text-muted-foreground">{person.status === "Inactive" ? "Inactive" : role}</span>
        </span>
      </button>
    </li>
  )
}

/** Users of the clinic by zone: where they work, and what they may see and do there. */
export function ClinicUsersModule() {
  const router = useRouter()
  const asked = useSearchParams().get("id")
  const { staff } = useClinicSetup()
  const { branchList } = useBranch()
  const store = useClinicUsers()
  const roleName = useRoleName()
  const [show, setShow] = useState<"all" | Zone>("all")
  const [search, setSearch] = useState("")
  const [picked, setPicked] = useState(asked)
  const [dialog, setDialog] = useState<{ person?: Staff; zone?: Zone } | null>(null)

  const people = staff.filter((s) => s.role === "user")
  const drafts = useDrafts<Draft>(people.map((p) => ({ id: p.id, ...setupOf(p, store) })))
  const placeOf = (p: Staff) => setupOf(p, store).place
  const inZone = (p: Staff, zone?: Zone) => branchList.some((b) => b.zone === zone && covers(placeOf(p), b))
  const words = search.trim().toLowerCase()
  const zones = [...ZONES, undefined]
    .filter((z) => (show === "all" ? z || people.some((p) => inZone(p, z)) : z === show))
    .map((zone) => ({ zone, branches: branchList.filter((b) => b.zone === zone), own: people.filter((p) => inZone(p, zone) && `${p.name} ${p.email} ${branchList.filter((b) => covers(placeOf(p), b)).map((b) => `${b.name} ${b.city}`).join(" ")}`.toLowerCase().includes(words)) }))
  const person = people.find((p) => p.id === picked) ?? zones.flatMap((z) => z.own)[0]
  const draft = person && drafts.list.find((d) => d.id === person.id)
  const role = store.roles.find((r) => r.id === draft?.roleId)

  const switchOn = (p: Staff) => {
    const on = p.status === "Inactive"
    if (on && emailInUse(staff.filter((s) => s.id !== p.id), p.email)) return toast.error("This email ID already exists", { description: "Change the email first." })
    saveStaff({ ...p, status: on ? "Active" : "Inactive" })
    toast.success(`${p.name} ${on ? "can sign in again" : "can no longer sign in"}`)
  }

  return (
    <OneScreen title="Users">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip
          label="Show"
          value={show}
          onChange={setShow}
          stats={[
            { id: "all", label: "All users", hint: "Every user of the clinic", icon: Users, tone: "blue", value: people.length },
            ...ZONES.map((z) => ({ id: z, label: `${z} zone`, hint: `Users with branches in the ${z} zone`, icon: MapPinned, tone: "sky" as const, value: people.filter((p) => inZone(p, z)).length })),
          ]}
        />
        <BigButton main icon={Plus} onClick={() => setDialog({ zone: show === "all" ? undefined : show })}>
          Add user
        </BigButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[20rem_1fr]">
        <section aria-label="Users by zone" className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs max-lg:max-h-96">
          <div className="border-b p-2">
            <TextInput size="sm" aria-label="Search users" placeholder="Search name, branch or city…" leftSection={<Search className="size-4" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {zones.map(({ zone, branches, own }) => (
              <section key={zone ?? "none"} aria-label={zone ? `${zone} zone` : "No zone"}>
                <header className="sticky top-0 z-10 flex h-9 items-center gap-2 border-b bg-muted pr-2 pl-3">
                  <MapPinned className="size-4 text-primary" aria-hidden />
                  <h2 className="flex-1 text-[13px] font-semibold">
                    {zone ? `${zone} zone` : "No zone yet"} <span className="font-normal text-muted-foreground">· {branches.length === 1 ? "1 branch" : `${branches.length} branches`}</span>
                  </h2>
                  {zone && branches.length > 0 && (
                    <Button variant="ghost" size="icon-xs" className="text-primary hover:bg-primary/10" title={`Add a user for the ${zone} zone`} aria-label={`Add a user for the ${zone} zone`} onClick={() => setDialog({ zone })}>
                      <Plus />
                    </Button>
                  )}
                </header>
                <ul className="space-y-1 p-2">
                  {own.map((p) => (
                    <Row key={p.id} person={p} current={p.id === person?.id} dirty={drafts.isDirty(p.id)} role={roleName(p)} note={zone && placeOf(p).zones.includes(zone) ? "Whole zone" : branches.filter((b) => covers(placeOf(p), b)).map((b) => b.name).join(", ")} onOpen={() => setPicked(p.id)} />
                  ))}
                  {!own.length && <li className="px-2 py-1.5 text-[13px] text-muted-foreground">{words ? "Nobody found" : "No user yet"}</li>}
                </ul>
              </section>
            ))}
          </div>
        </section>

        {person && draft ? (
          <Pane
            icon={UserCog}
            title={
              <span className="flex items-center gap-2">
                {person.name} <StatusBadge status={person.status} />
              </span>
            }
            note={`${person.email} · ${person.phone}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {person.status !== "Inactive" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[13px]!"
                    title="For the demo: signs you in as this user. To come back, log out and sign in with your own email."
                    onClick={() => {
                      signIn(person.id)
                      router.push(HOME)
                      toast(`You now see the screens of ${person.name}`, { description: "To come back, log out and sign in with your own email." })
                    }}
                  >
                    <Eye /> See their screens
                  </Button>
                )}
                <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setDialog({ person })}>
                  <Pencil /> Edit
                </Button>
                <Button variant={person.status === "Inactive" ? "default" : "outline"} size="sm" className="text-[13px]!" onClick={() => switchOn(person)}>
                  <Power /> {person.status === "Inactive" ? "Activate" : "Deactivate"}
                </Button>
              </div>
            }
            bodyClassName="space-y-4"
            footer={
              <SaveBar
                dirty={drafts.isDirty(person.id)}
                idle={role ? `Follows the role “${role.name}”. Changing one level makes it custom.` : "Set for this person alone"}
                onDiscard={() => drafts.drop(person.id)}
                onSave={() => {
                  const { place, roleId, levels } = draft
                  saveSetup(person.id, { place, roleId, levels })
                  drafts.drop(person.id)
                  toast.success(`Access of ${person.name} saved`)
                }}
              />
            }
          >
            <section className="space-y-1.5">
              <h3 className="text-[13px] font-semibold">Looks after</h3>
              <ul className="flex flex-wrap gap-1.5">
                {draft.place.zones.map((z) => (
                  <li key={z}>
                    <Badge>
                      <MapPinned aria-hidden /> {z} zone
                    </Badge>
                  </li>
                ))}
                {branchList
                  .filter((b) => covers(draft.place, b))
                  .map((b) => (
                    <li key={b.id}>
                      <Badge variant="outline">
                        <Building aria-hidden /> {b.name}, {b.city}
                      </Badge>
                    </li>
                  ))}
              </ul>
            </section>
            <section className="space-y-2">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h3 className="text-[13px] font-semibold">What they can see and do there</h3>
                <Select
                  size="xs"
                  className="w-52"
                  aria-label="Role"
                  allowDeselect={false}
                  data={[...store.roles.map((r) => ({ value: r.id, label: r.name })), ...(role ? [] : [{ value: "", label: "Custom" }])]}
                  value={draft.roleId ?? ""}
                  onChange={(id) => {
                    const next = store.roles.find((r) => r.id === id)
                    if (next) drafts.edit({ ...draft, roleId: next.id, levels: next.levels })
                  }}
                />
              </div>
              <AccessMatrix value={draft.levels} onChange={(levels) => drafts.edit({ ...draft, roleId: undefined, levels })} />
            </section>
          </Pane>
        ) : (
          <p className="rounded-2xl border bg-card p-10 text-center text-[13px] text-muted-foreground">No user here yet.</p>
        )}
      </div>

      {dialog && (
        <UserDialog
          person={dialog.person}
          zone={dialog.zone}
          onClose={() => setDialog(null)}
          onSaved={(id) => {
            drafts.drop(id)
            setPicked(id)
            setShow("all")
            setSearch("")
          }}
        />
      )}
    </OneScreen>
  )
}
