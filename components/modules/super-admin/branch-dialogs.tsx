"use client"

import { useState } from "react"
import { Checkbox, MultiSelect, Select, TextInput } from "@mantine/core"
import { Building, CircleAlert, DoorOpen, MapPin, Plus, Power, Sparkles, Users } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { saveStaff, useClinicSetup } from "@/components/use-clinic-setup"
import { findPlace } from "@/lib/check-photo"
import { MAX_AWAY } from "@/lib/clinic-check"
import { branchName, ORGANISATION, TODAY, ZONES } from "@/lib/data"
import { formatINR, ROLE_LABELS } from "@/lib/format"
import { placeText, readPlace } from "@/lib/place"
import { DEFAULT_SHIFT, weekOf } from "@/lib/schedule"
import type { Appointment, Branch, Room, RoomType, Zone } from "@/lib/types"

const ROOM_TYPES: RoomType[] = ["Consultation", "Procedure", "Laser", "OT", "Hair Transplant"]
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** A visit that still has to happen. */
export const isComing = (a: Appointment) => a.date >= TODAY && !["Completed", "Cancelled", "No Show"].includes(a.status)
export const visits = (n: number) => (n === 1 ? "1 coming appointment" : `${n} coming appointments`)

/** What a branch still needs before patients can be seen there. */
export function useMissing(branchId: string) {
  const { roomList } = useBranch()
  const { staff } = useClinicSetup()
  return [
    { tab: "rooms" as const, label: "Add at least one room", done: roomList.some((r) => r.branchId === branchId) },
    { tab: "staff" as const, label: "Add at least one doctor", done: staff.some((s) => s.branchId === branchId && s.role === "doctor") },
  ]
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /> <span>{children}</span>
    </p>
  )
}

export function BranchDialog({ branch, zone, onClose, onAdded }: { branch?: Branch; /** Chosen already for a new branch. */ zone?: Zone; onClose: () => void; onAdded: (b: Branch) => void }) {
  const { branchList, roomList, addBranch, updateBranch, addRoom } = useBranch()
  const { staff } = useClinicSetup()
  const [form, setForm] = useState({
    name: branch?.name ?? "",
    code: branch?.code ?? "",
    city: branch?.city ?? "",
    zone: (branch?.zone ?? zone ?? null) as Zone | null,
    address: branch?.address ?? "",
    phone: branch?.phone ?? "",
    email: branch?.email ?? "",
    inCharge: branch?.inCharge ?? "",
    gstin: branch?.gstin ?? "",
    whatsappNumber: branch?.whatsappNumber ?? "",
    place: branch?.place ? placeText(branch.place) : "",
  })
  const [finding, setFinding] = useState(false)
  const [copyFrom, setCopyFrom] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const text = (key: Exclude<keyof typeof form, "zone">) => ({ value: form[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: ["code", "gstin"].includes(key) ? e.currentTarget.value.toUpperCase() : e.currentTarget.value }) })
  const people = [...new Set([form.inCharge, ...staff.filter((s) => s.role === "user" || s.role === "admin").map((s) => s.name)])].filter(Boolean)
  const others = branchList.filter((b) => b.id !== branch?.id)
  const badPhone = (value: string) => !!value.trim() && value.replace(/\D/g, "").length < 10

  const problem = !form.name.trim()
    ? "Enter the branch name"
    : others.some((b) => b.name.toLowerCase() === form.name.trim().toLowerCase())
      ? "Another branch has this name"
      : !/^[A-Z]{3,4}$/.test(form.code)
        ? "The short code needs 3 or 4 letters"
        : others.some((b) => b.code === form.code)
          ? "Another branch has this short code"
          : !form.city.trim()
            ? "Enter the city"
            : !form.zone
              ? "Choose the zone"
              : !form.address.trim()
                ? "Enter the address"
                : badPhone(form.phone) || badPhone(form.whatsappNumber)
                  ? "The phone number is too short"
                  : form.email && !/^\S+@\S+\.\S+$/.test(form.email)
                    ? "Check the email address"
                    : form.gstin && !GSTIN.test(form.gstin)
                      ? "Check the GSTIN. It has 15 letters and numbers."
                      : form.place.trim() && !readPlace(form.place)
                        ? "Check the map location. It looks like 28.56720, 77.21930."
                        : ""

  const setToHere = async () => {
    setFinding(true)
    const here = await findPlace()
    setFinding(false)
    // A computer without GPS often knows only the area.
    if (here && here.within <= MAX_AWAY / 2) setForm((now) => ({ ...now, place: placeText(here) }))
    else toast.error(here ? "This device knows its location only roughly" : "The location is not known", { description: "Open this on a phone at the clinic, or copy the location from Google Maps." })
  }

  const save = () => {
    const details = {
      name: form.name.trim(),
      code: form.code,
      city: form.city.trim(),
      zone: form.zone ?? undefined,
      address: form.address.trim(),
      phone: form.phone.trim(),
      inCharge: form.inCharge,
      email: form.email.trim() || undefined,
      gstin: form.gstin || undefined,
      whatsappNumber: form.whatsappNumber.trim() || undefined,
      place: readPlace(form.place),
    }
    if (branch) {
      updateBranch(branch.id, details)
      toast.success(`${details.name} saved`)
    } else {
      const source = branchList.find((b) => b.id === copyFrom)
      const created = addBranch({ ...details, status: "Onboarding", hours: source?.hours ?? weekOf(DEFAULT_SHIFT), prices: source?.prices, notOffered: source?.notOffered })
      if (source) for (const { name, type, equipment } of roomList.filter((r) => r.branchId === source.id)) addRoom({ name, type, equipment, branchId: created.id, status: "Available" })
      toast.success(`${created.name} added`, { description: "Finish the setup, then activate it to take bookings." })
      onAdded(created)
    }
    onClose()
  }

  return (
    <FormDialog icon={Building} title={branch ? `Edit ${branch.name}` : "Add branch"} description="All branches share the same patients and treatments" problem={problem} submit={branch ? "Save changes" : "Add branch"} onSubmit={save} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-6">
        <TextInput className="sm:col-span-4" label="Branch name" required placeholder="e.g. Jubilee Hills" maxLength={40} {...text("name")} />
        <TextInput className="sm:col-span-2" label="Short code" required placeholder="HYD" maxLength={4} disabled={!!branch} title={branch ? "Used in bill numbers and patient IDs, so it cannot change" : undefined} {...text("code")} />
        <TextInput className="sm:col-span-6" label="Address" required placeholder="Building, street, area, PIN code" maxLength={150} {...text("address")} />
        <TextInput className="sm:col-span-2" label="City" required placeholder="Hyderabad" maxLength={40} {...text("city")} />
        <Select className="sm:col-span-2" label="Zone" required placeholder="Choose" allowDeselect={false} data={ZONES} value={form.zone} onChange={(zone) => set({ zone: zone as Zone })} comboboxProps={inDialog} />
        <Select className="sm:col-span-2" label="In charge" placeholder="Choose" searchable clearable data={people} value={form.inCharge || null} onChange={(name) => set({ inCharge: name ?? "" })} comboboxProps={inDialog} />
        <TextInput className="sm:col-span-3" label="Phone" type="tel" placeholder="+91 40 4000 0000" maxLength={20} {...text("phone")} />
        <TextInput className="sm:col-span-3" label="Email" type="email" placeholder="hyd@clinic.in" maxLength={80} {...text("email")} />
        <TextInput className="sm:col-span-3" label="WhatsApp number" type="tel" placeholder={ORGANISATION.supportPhone} description="Empty: the company number is used" maxLength={20} {...text("whatsappNumber")} />
        <TextInput className="sm:col-span-3" label="GSTIN" placeholder={ORGANISATION.gstin} description="Empty: the company GSTIN is used" maxLength={15} {...text("gstin")} />
        <div className="flex items-end gap-2 sm:col-span-6">
          <TextInput className="flex-1" label="Map location" placeholder="28.56720, 77.21930" description={`Copy it from Google Maps. Photos of the clinic check must then be taken within ${MAX_AWAY} m of it.`} maxLength={40} {...text("place")} />
          <Button type="button" variant="outline" disabled={finding} onClick={() => void setToHere()}>
            <MapPin /> {finding ? "Finding…" : "I am there now"}
          </Button>
        </div>
        {!branch && <Select className="sm:col-span-6" label="Copy rooms, timings and prices from" description="Saves time. You can change everything later." placeholder="Do not copy, start empty" clearable data={others.map((b) => ({ value: b.id, label: `${b.name}, ${b.city}` }))} value={copyFrom} onChange={setCopyFrom} comboboxProps={inDialog} />}
      </div>
    </FormDialog>
  )
}

/** Asks before a branch opens or closes for bookings. */
export function StatusDialog({ branch, onClose }: { branch: Branch; onClose: () => void }) {
  const { branchList, updateBranch } = useBranch()
  const { appointments } = useAppointments()
  const missing = useMissing(branch.id).filter((m) => !m.done)
  const closing = branch.status === "Active"
  const coming = appointments.filter((a) => a.branchId === branch.id && isComing(a)).length
  const only = closing && branchList.filter((b) => b.status === "Active").length === 1
  const points = closing ? ["New appointments cannot be booked, by staff or by patients", "It leaves the branch list at the top of each page", "Old visits, bills and reports stay as they are"] : ["Staff and patients can book appointments here", "It shows in the branch list at the top of each page"]
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Power}
      title={`${closing ? "Deactivate" : "Activate"} ${branch.name}?`}
      description={`${branch.city} · ${branch.code}`}
      problem={only ? "At least one branch has to stay active" : ""}
      submit={closing ? "Deactivate" : "Activate"}
      onClose={onClose}
      onSubmit={() => {
        const before = branch.status
        updateBranch(branch.id, { status: closing ? "Inactive" : "Active" })
        toast.success(`${branch.name} is ${closing ? "inactive" : "active"}`, { action: { label: "Undo", onClick: () => updateBranch(branch.id, { status: before }) } })
        onClose()
      }}
    >
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {closing && coming > 0 && <Note>{visits(coming)} will stay in the calendar. Cancel them or tell the patients.</Note>}
      {!closing && missing.length > 0 && <Note>Not ready yet: {missing.map((m) => m.label.toLowerCase()).join(" and ")}. Until then nobody can be seen here.</Note>}
    </FormDialog>
  )
}

export function RoomDialog({ branchId, room, onClose }: { branchId: string; room?: Room; onClose: () => void }) {
  const { roomList, addRoom, updateRoom } = useBranch()
  const { appointments } = useAppointments()
  const [name, setName] = useState(room?.name ?? "")
  const [type, setType] = useState<RoomType | null>(room?.type ?? null)
  const [equipment, setEquipment] = useState(room?.equipment ?? "")
  const taken = roomList.some((r) => r.branchId === branchId && r.id !== room?.id && r.name.toLowerCase() === name.trim().toLowerCase())
  const coming = room ? appointments.filter((a) => a.roomId === room.id && isComing(a)).length : 0
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={DoorOpen}
      title={room ? `Edit ${room.name}` : "Add room"}
      description={branchName(branchId)}
      problem={!name.trim() ? "Enter the room name" : taken ? "This branch already has a room with this name" : !type ? "Choose the type" : ""}
      submit={room ? "Save changes" : "Add room"}
      onClose={onClose}
      onSubmit={() => {
        if (!type) return
        const details = { name: name.trim(), type, equipment: equipment.trim() }
        if (room) updateRoom(room.id, details)
        else addRoom({ ...details, branchId, status: "Available" })
        toast.success(`${details.name} ${room ? "saved" : "added"}`)
        onClose()
      }}
    >
      <TextInput label="Room name" required placeholder="e.g. Laser Suite 2" maxLength={40} value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <Select label="Type" required description={coming ? `Cannot change: this room has ${visits(coming)}` : "Decides which treatments can be booked here"} placeholder="Choose" allowDeselect={false} disabled={coming > 0} data={ROOM_TYPES} value={type} onChange={(v) => setType(v as RoomType)} comboboxProps={inDialog} />
      <TextInput label="Equipment" placeholder="e.g. Diode laser, cooling unit" maxLength={100} value={equipment} onChange={(e) => setEquipment(e.currentTarget.value)} />
    </FormDialog>
  )
}

/** Brings people here from other branches, or sends one person (`staffId`) away. */
export function MoveStaffDialog({ branchId, staffId, onClose }: { branchId: string; staffId?: string; onClose: () => void }) {
  const { branchList } = useBranch()
  const { staff } = useClinicSetup()
  const { appointments } = useAppointments()
  const [ids, setIds] = useState<string[]>(staffId ? [staffId] : [])
  const [to, setTo] = useState<string | null>(staffId ? null : branchId)
  const people = staff.filter((s) => ids.includes(s.id))
  const coming = appointments.filter((a) => isComing(a) && people.some((p) => p.branchId === a.branchId && (p.id === a.doctorId || p.id === a.therapistId))).length
  const options = branchList
    .filter((b) => b.id !== branchId)
    .map((b) => ({ group: b.name, items: staff.filter((s) => s.branchId === b.id && s.role !== "super_admin").map((s) => ({ value: s.id, label: `${s.name} · ${ROLE_LABELS[s.role]}` })) }))
    .filter((g) => g.items.length)
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Users}
      title={staffId ? `Move ${people[0]?.name}` : "Bring staff here"}
      description={staffId ? `Now at ${branchName(branchId)}` : `They move to ${branchName(branchId)} from their branch`}
      problem={!ids.length ? "Choose who moves" : !to ? "Choose the branch" : ""}
      submit={ids.length > 1 ? `Move ${ids.length} people` : "Move"}
      onClose={onClose}
      onSubmit={() => {
        if (!to) return
        people.forEach((p) => saveStaff({ ...p, branchId: to }))
        toast.success(`${people.length === 1 ? people[0].name : `${people.length} people`} moved to ${branchName(to)}`, { action: { label: "Undo", onClick: () => people.forEach((p) => saveStaff(p)) } })
        onClose()
      }}
    >
      {staffId ? <Select label="New branch" required placeholder="Choose" allowDeselect={false} data={branchList.filter((b) => b.id !== branchId).map((b) => ({ value: b.id, label: `${b.name}, ${b.city}` }))} value={to} onChange={setTo} comboboxProps={inDialog} /> : <MultiSelect label="Who" required searchable placeholder={ids.length ? "" : "Choose doctors and staff"} nothingFoundMessage="Nobody found" data={options} value={ids} onChange={setIds} comboboxProps={{ ...inDialog, position: "top" }} />}
      {coming > 0 && <Note>{visits(coming)} at the old branch will stay there. Give them to someone else from the calendar.</Note>}
    </FormDialog>
  )
}

/** Puts clinic treatments that this branch does not do on its list. */
export function AddTreatmentDialog({ b, onNew, onClose }: { b: Branch; onNew: () => void; onClose: () => void }) {
  const { updateBranch } = useBranch()
  const { procedures } = useClinicSetup()
  const [ids, setIds] = useState<string[]>([])
  const missing = procedures.filter((p) => p.active && b.notOffered?.includes(p.id))
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Sparkles}
      title="Add treatment"
      description={`Patients can then book it at ${b.name}`}
      problem={!missing.length ? "" : !ids.length ? "Choose at least one" : `${ids.length} chosen`}
      submit={ids.length > 1 ? `Add ${ids.length} treatments` : "Add"}
      canSubmit={ids.length > 0}
      onClose={onClose}
      onSubmit={() => {
        updateBranch(b.id, { notOffered: b.notOffered?.filter((id) => !ids.includes(id)) })
        toast.success(`${ids.length === 1 ? missing.find((p) => p.id === ids[0])?.name : `${ids.length} treatments`} added to ${b.name}`)
        onClose()
      }}
    >
      {missing.length ? (
        <Checkbox.Group label="Not done here now" value={ids} onChange={setIds}>
          <div className="mt-1.5 max-h-72 divide-y overflow-y-auto rounded-xl border">
            {missing.map((p) => (
              <Checkbox
                key={p.id}
                value={p.id}
                className="px-3 py-2.5 hover:bg-muted/50"
                label={`${p.name} · ${p.duration} min · ${formatINR(b.prices?.[p.id] ?? p.price)}`}
              />
            ))}
          </div>
        </Checkbox.Group>
      ) : (
        <p className="rounded-xl border border-dashed px-4 py-5 text-center text-[13px] text-muted-foreground">Every treatment of the clinic is already done here.</p>
      )}
      <Button variant="outline" className="w-full text-[13px]!" onClick={onNew}>
        <Plus /> Create a new treatment
      </Button>
    </FormDialog>
  )
}
