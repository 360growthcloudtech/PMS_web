"use client"

import { useState } from "react"
import { MultiSelect, NumberInput, Select, TextInput } from "@mantine/core"
import { UserPlus } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { HoursEditor } from "@/components/hours-editor"
import { api } from "@/lib/api/client"
import type { Branch, RoleKind, StaffChoices, StaffMember } from "@/lib/api/clinic"
import { change, leaveList, staffList } from "@/lib/clinic-data"
import { DEFAULT_SHIFT, hoursProblem, weekOf } from "@/lib/schedule"
import { hoursOfWeek, seesPatients, showMobile, STATUS_LABELS, weekOfHours } from "@/lib/staff"

/** Changes `person`, or adds somebody: a new person starts with the first job title of this `kind`. */
export function StaffDialog({ person, kind = "Doctor", choices, branches, people, onClose }: { person?: StaffMember; kind?: RoleKind; choices: StaffChoices; branches: Branch[]; people: StaffMember[]; onClose: () => void }) {
  const open = branches.filter((b) => b.isOpen || person?.branchIds.includes(b.id))
  // A doctor can be in several branches. Everybody else starts in the first one and is moved on the board.
  const branch = branches.find((b) => b.id === person?.branchId) ?? branches.find((b) => b.isOpen)
  const [form, setForm] = useState({
    name: person?.name ?? "",
    roleId: person?.roleId ?? (choices.roles.find((r) => r.kind === kind) ?? choices.roles[0])?.id ?? "",
    branchIds: person?.branchIds ?? (open.length === 1 ? [open[0].id] : []),
    mobile: person ? showMobile(person.mobile).replace(/^\+91\s*/, "") : "",
    email: person?.email ?? "",
    speciality: person?.speciality ?? "",
    qualification: person?.qualification ?? "",
    experience: (person?.experienceYears ?? "") as number | string,
    fee: (person?.consultFee ?? "") as number | string,
    treatmentIds: person?.treatmentIds ?? [],
    status: person?.status ?? "Active",
    hours: person ? weekOfHours(person.hours) : weekOf(DEFAULT_SHIFT),
  })
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  const role = choices.roles.find((r) => r.id === form.roleId)
  const isDoctor = role?.kind === "Doctor"
  const treats = !!role && seesPatients(role)
  const typed = form.name.trim()
  const name = isDoctor && typed && !/^dr\.?\s/i.test(typed) ? `Dr. ${typed}` : typed
  const digits = form.mobile.replace(/\D/g, "")
  const abroad = form.mobile.trim().startsWith("+")
  const same = people.find((p) => p.id !== person?.id && p.status !== "Left" && p.mobile === (abroad ? `+${digits}` : `+91${digits}`))
  const problem = !name
    ? "Enter the name"
    : !role
      ? "Choose the role"
      : !branch
        ? "Add a branch first"
        : isDoctor && !form.branchIds.length
          ? "Choose at least one branch"
          : !abroad && digits.length !== 10
            ? "Enter a 10-digit mobile number"
            : same && form.status !== "Left"
              ? `This mobile number belongs to ${same.name}`
              : form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())
                ? "Check the email address"
                : isDoctor && !Number(form.fee)
                  ? "Enter the consultation fee"
                  : hoursProblem(form.hours)

  const save = async () => {
    if (!branch) return
    const staffDetails = {
      name,
      roleId: form.roleId,
      // The main branch stays as long as it is chosen.
      branchId: isDoctor && !form.branchIds.includes(branch.id) ? form.branchIds[0] : branch.id,
      branchIds: isDoctor ? form.branchIds : null,
      mobile: form.mobile,
      email: form.email.trim() || null,
      speciality: form.speciality.trim(),
      qualification: form.qualification.trim(),
      experienceYears: form.experience === "" ? null : Number(form.experience),
      consultFee: isDoctor ? Number(form.fee) : null,
      status: form.status,
      treatmentIds: treats ? form.treatmentIds : [],
      hours: hoursOfWeek(form.hours),
    }
    await change(person ? api.staff.save({ id: person.id, staffDetails }) : api.staff.add({ staffDetails }), staffList, leaveList)
    toast.success(person ? `${name} updated` : `${name} added`)
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-3xl" icon={UserPlus} title={person ? `Edit ${person.name}` : isDoctor ? "Add doctor" : "Add staff"} description={isDoctor ? "Details, branches, treatments and working hours" : person || !branch ? "Details, treatments and working hours" : `Starts in ${branch.name}. Drag the card into another branch to move them`} problem={problem} submit={person ? "Save changes" : isDoctor ? "Add doctor" : "Add staff"} onSubmit={save} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextInput label="Name" required placeholder="Full name" value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
        <Select label="Role" allowDeselect={false} data={choices.roles.map((r) => ({ value: r.id, label: r.name }))} value={form.roleId} onChange={(v) => v && set({ roleId: v })} comboboxProps={inDialog} />
        <TextInput label="Mobile number" required type="tel" placeholder="98765 43210" leftSection={abroad ? undefined : <span className="text-xs">+91</span>} value={form.mobile} onChange={(e) => set({ mobile: e.currentTarget.value })} />
        <TextInput label="Email" type="email" placeholder="name@example.com" value={form.email} onChange={(e) => set({ email: e.currentTarget.value })} />
        <NumberInput label="Experience" suffix=" years" placeholder="0 years" min={0} max={60} allowDecimal={false} allowNegative={false} hideControls value={form.experience} onChange={(v) => set({ experience: v })} />
        <TextInput label="Speciality" placeholder={isDoctor ? "e.g. Clinical Dermatology" : "e.g. Laser Therapist"} value={form.speciality} onChange={(e) => set({ speciality: e.currentTarget.value })} />
        <TextInput label="Qualification" placeholder={isDoctor ? "e.g. MBBS, MD" : "Optional"} value={form.qualification} onChange={(e) => set({ qualification: e.currentTarget.value })} />
        {isDoctor && <NumberInput label="Consultation fee" required prefix="₹" placeholder="₹0" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={form.fee} onChange={(v) => set({ fee: v })} />}
        {person && <Select label="Status" allowDeselect={false} data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} value={form.status} onChange={(v) => v && set({ status: v as StaffMember["status"] })} comboboxProps={inDialog} />}
      </div>
      {isDoctor && <MultiSelect label="Branches" required searchable placeholder={form.branchIds.length ? "" : "Choose one or more branches"} nothingFoundMessage="Nothing found" data={open.map((b) => ({ value: b.id, label: b.name }))} value={form.branchIds} onChange={(v) => set({ branchIds: v })} comboboxProps={inDialog} />}
      {treats && <MultiSelect label="Treatments they do" searchable placeholder={form.treatmentIds.length ? "" : "Choose treatments"} nothingFoundMessage="Nothing found" data={choices.treatments.map((t) => ({ value: t.id, label: t.name }))} value={form.treatmentIds} onChange={(v) => set({ treatmentIds: v })} comboboxProps={inDialog} />}
      <section className="space-y-1.5">
        <p className="text-sm font-medium">Working hours</p>
        <HoursEditor modes={treats} value={form.hours} onChange={(hours) => set({ hours })} />
      </section>
    </FormDialog>
  )
}
