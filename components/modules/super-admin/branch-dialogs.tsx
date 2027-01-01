"use client"

import { useState } from "react"
import { Select, TextInput } from "@mantine/core"
import { Building, CircleAlert, Power } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { PhoneInput } from "@/components/phone-input"
import { PlacePicker } from "@/components/place-picker"
import { api } from "@/lib/api/client"
import type { Branch, StaffMember } from "@/lib/api/clinic"
import { MAX_AWAY } from "@/lib/clinic-check"
import { branchList, change, roomList, treatmentList } from "@/lib/clinic-data"
import { emailProblem, gstinProblem } from "@/lib/contact"
import { phoneForForm, phoneProblem, savedPhone } from "@/lib/phone"
import { type Place } from "@/lib/place"

export const ZONES = ["North", "South", "East", "West"]

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /> <span>{children}</span>
    </p>
  )
}

export function BranchDialog({ branch, zone, branches, staff, onClose, onAdded }: { branch?: Branch; /** Chosen already for a new branch. */ zone?: string; branches: Branch[]; staff: StaffMember[]; onClose: () => void; onAdded: (id: string) => void }) {
  const [form, setForm] = useState({
    name: branch?.name ?? "",
    code: branch?.code ?? "",
    city: branch?.city ?? "",
    zone: branch?.zone ?? zone ?? null,
    address: branch?.address ?? "",
    phone: phoneForForm(branch?.phone ?? ""),
    email: branch?.email ?? "",
    inChargeId: branch?.inChargeId ?? null,
    gstin: branch?.gstin ?? "",
    whatsappNumber: phoneForForm(branch?.whatsappNumber ?? ""),
    place: branch?.latitude != null && branch.longitude != null ? ({ lat: branch.latitude, lng: branch.longitude } as Place) : undefined,
  })
  /** After a press on the button every mistake is shown at its field. Before that only at fields that were left. */
  const [tried, setTried] = useState(false)
  const [left, setLeft] = useState<string[]>([])
  const [copyFrom, setCopyFrom] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const text = (key: Exclude<keyof typeof form, "zone" | "inChargeId" | "place">) => ({ value: form[key], error: errorOf(key), onBlur: () => leave(key), onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: ["code", "gstin"].includes(key) ? e.currentTarget.value.toUpperCase() : e.currentTarget.value }) })
  const phone = (key: "phone" | "whatsappNumber") => ({ value: form[key], error: errorOf(key), onBlur: () => leave(key), onChange: (value: string) => set({ [key]: value }) })
  const people = staff.filter((s) => s.status !== "Left" || s.id === form.inChargeId).map((s) => ({ value: s.id, label: s.name }))
  const zones = [...new Set([...ZONES, ...branches.flatMap((b) => b.zone ?? [])])]
  const others = branches.filter((b) => b.id !== branch?.id)

  const name = form.name.trim().toLowerCase()
  const problems: Partial<Record<keyof typeof form, string>> = {
    name: !name ? "Enter the branch name" : others.some((b) => b.name.toLowerCase() === name) ? "Another branch has this name" : "",
    code: branch ? "" : !/^[A-Z0-9]{2,4}$/.test(form.code) ? "Enter 2 to 4 letters or numbers" : others.some((b) => b.code === form.code) ? "Another branch has this code" : "",
    address: form.address.trim() ? "" : "Enter the address",
    city: form.city.trim() ? "" : "Enter the city",
    zone: form.zone ? "" : "Choose the zone",
    phone: phoneProblem(form.phone, "any"),
    email: emailProblem(form.email),
    whatsappNumber: phoneProblem(form.whatsappNumber, "mobile"),
    gstin: gstinProblem(form.gstin),
  }
  const wrong = Object.values(problems).filter(Boolean).length
  const errorOf = (key: keyof typeof form) => ((tried || left.includes(key)) && problems[key]) || undefined
  const leave = (key: keyof typeof form) => setLeft((now) => [...now, key])

  const save = async () => {
    setTried(true)
    if (wrong || !form.zone) return
    const details = {
      name: form.name.trim(),
      zone: form.zone,
      address: form.address.trim(),
      city: form.city.trim(),
      phone: savedPhone(form.phone),
      email: form.email.trim() || null,
      whatsappNumber: savedPhone(form.whatsappNumber),
      gstin: form.gstin || null,
      inChargeId: form.inChargeId,
      latitude: form.place ? +form.place.lat.toFixed(6) : null,
      longitude: form.place ? +form.place.lng.toFixed(6) : null,
    }
    if (branch) {
      await change(api.branches.save({ id: branch.id, branchDetails: details }), branchList)
      toast.success(`${details.name} saved`)
    } else {
      const id = await api.branches.add({ addBranchRequest: { branch: details, code: form.code, copyFromId: copyFrom } })
      await Promise.all([branchList, roomList, treatmentList].map((list) => list.reload()))
      toast.success(`${details.name} added`, { description: "Finish the setup, then activate it to take bookings." })
      onAdded(id)
    }
    onClose()
  }

  return (
    <FormDialog icon={Building} title={branch ? `Edit ${branch.name}` : "Add branch"} description="Then put rooms, staff and treatments in it" problem={tried && wrong ? `Correct the ${wrong === 1 ? "field" : `${wrong} fields`} marked in red` : ""} canSubmit submit={branch ? "Save changes" : "Add branch"} onSubmit={save} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-6">
        <TextInput className="sm:col-span-4" label="Branch name" required placeholder="e.g. Jubilee Hills" maxLength={40} {...text("name")} />
        <TextInput className="sm:col-span-2" label="Short code" required placeholder="HYD" maxLength={4} disabled={!!branch} title={branch ? "Used in bill numbers, so it cannot change" : undefined} {...text("code")} />
        <div className="sm:col-span-6">
          <PlacePicker label="Map location" hint={`Fills in the address and city. Photos of the clinic check must then be taken within ${MAX_AWAY} m of it.`} exactWithin={MAX_AWAY / 2} value={form.place} onChange={(place) => setForm((now) => ({ ...now, place }))} onAddress={({ address, city }) => setForm((now) => ({ ...now, address, city: city || now.city }))} />
        </div>
        <TextInput className="sm:col-span-6" label="Address" required placeholder="Building, street, area, PIN code" maxLength={150} {...text("address")} />
        <TextInput className="sm:col-span-2" label="City" required placeholder="Hyderabad" maxLength={40} {...text("city")} />
        <Select className="sm:col-span-2" label="Zone" required placeholder="Choose" allowDeselect={false} data={zones} value={form.zone} error={errorOf("zone")} onChange={(zone) => set({ zone })} comboboxProps={inDialog} />
        <Select className="sm:col-span-2" label="In charge" placeholder="Choose" searchable clearable nothingFoundMessage="Nobody found" data={people} value={form.inChargeId} onChange={(inChargeId) => set({ inChargeId })} comboboxProps={inDialog} />
        <PhoneInput className="sm:col-span-3" label="Phone" {...phone("phone")} />
        <TextInput className="sm:col-span-3" label="Email" type="email" placeholder="hyd@clinic.in" maxLength={80} {...text("email")} />
        <PhoneInput className="sm:col-span-3" label="WhatsApp number" {...phone("whatsappNumber")} />
        <TextInput className="sm:col-span-3" label="GSTIN" placeholder="09ABCDE1234F1Z5" maxLength={15} {...text("gstin")} />
        {!branch && <Select className="sm:col-span-6" label="Copy timings, rooms and treatments from" description="Saves time. You can change everything later." placeholder="Do not copy, start empty" clearable data={others.map((b) => ({ value: b.id, label: `${b.name}, ${b.city}` }))} value={copyFrom} onChange={setCopyFrom} comboboxProps={inDialog} />}
      </div>
    </FormDialog>
  )
}

/** Asks before a branch opens or closes for bookings. */
export function StatusDialog({ branch, branches, missing, onClose }: { branch: Branch; branches: Branch[]; /** What it still needs before patients can be seen there. */ missing: string[]; onClose: () => void }) {
  const closing = branch.status === "Active"
  const only = closing && branches.filter((b) => b.status === "Active").length === 1
  const points = closing ? ["New appointments cannot be booked, by staff or by patients", "Nothing new can be put in it", "Old visits, bills and reports stay as they are"] : ["Staff and patients can book appointments here"]
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Power}
      title={`${closing ? "Deactivate" : "Activate"} ${branch.name}?`}
      description={[branch.city, branch.code].filter(Boolean).join(" · ")}
      problem={only ? "At least one branch has to stay active" : ""}
      submit={closing ? "Deactivate" : "Activate"}
      onClose={onClose}
      onSubmit={async () => {
        await change(api.branches.setOpen({ id: branch.id, openBranchRequest: { isOpen: !closing } }), branchList)
        toast.success(`${branch.name} is ${closing ? "inactive" : "active"}`)
        onClose()
      }}
    >
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {!closing && missing.length > 0 && <Note>Not ready yet: {missing.map((m) => m.toLowerCase()).join(" and ")}. Until then nobody can be seen here.</Note>}
    </FormDialog>
  )
}
