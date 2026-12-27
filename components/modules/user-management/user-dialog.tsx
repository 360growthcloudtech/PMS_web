"use client"

import { useState } from "react"
import { MultiSelect, Select, TextInput } from "@mantine/core"
import { UserCog } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { newId, saveStaff, useClinicSetup } from "@/components/use-clinic-setup"
import { saveSetup, setupOf, useClinicUsers } from "@/components/use-clinic-users"
import { Segments } from "@/components/workbench"
import { TODAY, ZONES } from "@/lib/data"
import { USER_ROLES } from "@/lib/user-access"
import { DEFAULT_SHIFT, weekOf } from "@/lib/schedule"
import type { Staff, Zone } from "@/lib/types"

const PLACES = [
  { value: "zones", label: "Whole zone" },
  { value: "branches", label: "Chosen branches" },
] as const

/** Adds a user, or changes who they are and where they work. `CUSTOM` keeps levels set by hand. */
const CUSTOM = "custom"
export function UserDialog({ person, zone, onClose, onSaved }: { person?: Staff; zone?: Zone; onClose: () => void; onSaved: (id: string) => void }) {
  const { staff } = useClinicSetup()
  const { branchList } = useBranch()
  const users = useClinicUsers()
  const setup = person && setupOf(person, users)
  const [name, setName] = useState(person?.name ?? "")
  const [mobile, setMobile] = useState(person?.phone.replace(/^\+91\s*/, "") ?? "")
  const [email, setEmail] = useState(person?.email ?? "")
  const [by, setBy] = useState<"zones" | "branches">(setup && !setup.place.zones.length ? "branches" : "zones")
  const [zones, setZones] = useState<string[]>(setup?.place.zones ?? (zone ? [zone] : []))
  const [branchIds, setBranchIds] = useState(setup?.place.branchIds ?? [])
  const [roleId, setRoleId] = useState(setup ? (setup.roleId ?? CUSTOM) : USER_ROLES[1].id)

  const digits = mobile.replace(/\D/g, "")
  const phone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  const others = staff.filter((s) => s.id !== person?.id)
  const samePhone = others.find((s) => s.phone === phone)
  const covered = branchList.filter((b) => (by === "zones" ? b.zone && zones.includes(b.zone) : branchIds.includes(b.id)))
  const problem = !name.trim()
    ? "Enter the name"
    : digits.length !== 10
      ? "Enter a 10-digit mobile number"
      : samePhone
        ? `This mobile number belongs to ${samePhone.name}`
        : !/^\S+@\S+\.\S+$/.test(email.trim())
          ? "Enter the email they will sign in with"
          : emailInUse(others, email)
            ? "This email ID already exists"
            : !covered.length
              ? by === "zones"
                ? "Choose at least one zone"
                : "Choose at least one branch"
              : ""

  const save = () => {
    const id = person?.id ?? newId("ST")
    saveStaff({
      rating: 0,
      joinedOn: TODAY,
      experience: 0,
      hours: weekOf(DEFAULT_SHIFT),
      status: "Active",
      ...person,
      id,
      role: "user",
      name: name.trim(),
      phone,
      email: email.trim(),
      branchId: covered.some((b) => b.id === person?.branchId) ? person!.branchId : covered[0].id,
    })
    saveSetup(id, {
      place: by === "zones" ? { zones: zones as Zone[], branchIds: [] } : { zones: [], branchIds },
      roleId: roleId === CUSTOM ? undefined : roleId,
      levels: users.roles.find((r) => r.id === roleId)?.levels ?? setup!.levels,
    })
    toast.success(person ? `${name.trim()} updated` : `${name.trim()} added`)
    onSaved(id)
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-xl" icon={UserCog} title={person ? `Edit ${person.name}` : "Add user"} description="Who they are, which branches they look after, and their role" problem={problem} submit={person ? "Save changes" : "Add user"} onSubmit={save} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label="Name" required placeholder="Full name" value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <TextInput label="Mobile number" required type="tel" placeholder="98765 43210" leftSection={<span className="text-xs">+91</span>} value={mobile} onChange={(e) => setMobile(e.currentTarget.value)} />
        <TextInput className="sm:col-span-2" label="Email" required type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.currentTarget.value)} />
      </div>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">Looks after</h3>
        <Segments label="Looks after" options={PLACES} value={by} onChange={setBy} />
        {by === "zones" ? (
          <MultiSelect aria-label="Zones" placeholder={zones.length ? "" : "Choose zones"} data={ZONES.map((z) => ({ value: z, label: `${z} zone (${branchList.filter((b) => b.zone === z).length})`, disabled: !branchList.some((b) => b.zone === z) }))} value={zones} onChange={setZones} comboboxProps={inDialog} />
        ) : (
          <MultiSelect aria-label="Branches" searchable placeholder={branchIds.length ? "" : "Choose branches"} data={branchList.map((b) => ({ value: b.id, label: `${b.name}, ${b.city}` }))} value={branchIds} onChange={setBranchIds} comboboxProps={inDialog} />
        )}
        <p className="text-xs text-muted-foreground">{covered.length ? `${covered.map((b) => b.name).join(", ")}${by === "zones" ? ". New branches of the zone are added by themselves." : ""}` : "They see nothing outside these branches."}</p>
      </section>
      <Select
        label="Role"
        description={users.roles.find((r) => r.id === roleId)?.hint ?? "Levels set for this person alone"}
        allowDeselect={false}
        data={[...users.roles.map((r) => ({ value: r.id, label: r.name })), ...(setup && !setup.roleId ? [{ value: CUSTOM, label: "Custom" }] : [])]}
        value={roleId}
        onChange={(v) => v && setRoleId(v)}
        comboboxProps={inDialog}
      />
    </FormDialog>
  )
}

/** An email can be used by one active person only. It is free again once that person is inactive. */
export const emailInUse = (people: Staff[], email: string) => people.some((s) => s.status !== "Inactive" && s.email.toLowerCase() === email.trim().toLowerCase())
