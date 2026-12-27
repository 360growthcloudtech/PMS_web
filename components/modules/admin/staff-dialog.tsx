"use client"

import { useState } from "react"
import { MultiSelect, NumberInput, Select, TextInput } from "@mantine/core"
import { UserPlus } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { useCurrentUser } from "@/components/current-user"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { HoursEditor } from "@/components/hours-editor"
import { newId, saveStaff, useClinicSetup } from "@/components/use-clinic-setup"
import { oneBranchOf, TODAY } from "@/lib/data"
import { ROLE_LABELS } from "@/lib/format"
import { DEFAULT_SHIFT, hoursProblem, weekOf } from "@/lib/schedule"
import type { Role, Staff } from "@/lib/types"

const ROLES: Role[] = ["doctor", "therapist", "counsellor", "receptionist", "pharmacist", "user", "admin"]
const STATUSES: Staff["status"][] = ["Active", "On Leave", "Inactive"]

export function StaffDialog({ person, role: initialRole = "doctor", onClose }: { person?: Staff; role?: Role; onClose: () => void }) {
  const { procedures, staff } = useClinicSetup()
  const { branch, branchList } = useBranch()
  // Users are added under User management. Only the super admin gives the two roles that see the most.
  const isOwner = useCurrentUser().role === "super_admin"
  const roles = ROLES.filter((r) => r === person?.role || (r !== "user" && (r !== "admin" || isOwner)))
  const [form, setForm] = useState({
    name: person?.name ?? "",
    role: person?.role ?? initialRole,
    branchId: person?.branchId ?? (oneBranchOf(branch)),
    phone: person?.phone.replace(/^\+91\s*/, "") ?? "",
    email: person?.email ?? "",
    speciality: person?.speciality ?? "",
    qualification: person?.qualification ?? "",
    experience: (person?.experience ?? "") as number | string,
    fee: (person?.fee ?? "") as number | string,
    procedures: person?.procedures ?? [],
    status: person?.status ?? "Active",
    hours: person?.hours ?? weekOf(DEFAULT_SHIFT),
  })
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  const isDoctor = form.role === "doctor"
  const treats = isDoctor || form.role === "therapist"
  const typed = form.name.trim()
  const name = isDoctor && typed && !/^dr\.?\s/i.test(typed) ? `Dr. ${typed}` : typed
  const digits = form.phone.replace(/\D/g, "")
  const phone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  const owner = staff.find((s) => s.id !== person?.id && s.phone === phone)
  const problem = !name
    ? "Enter the name"
    : digits.length !== 10
      ? "Enter a 10-digit mobile number"
      : owner
        ? `This mobile number belongs to ${owner.name}`
        : form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())
          ? "Check the email address"
          : isDoctor && !Number(form.fee)
            ? "Enter the consultation fee"
            : hoursProblem(form.hours)

  const save = () => {
    saveStaff({
      rating: 0,
      joinedOn: TODAY,
      ...person,
      id: person?.id ?? newId("ST"),
      name,
      role: form.role,
      branchId: form.branchId,
      phone,
      email: form.email.trim(),
      speciality: form.speciality.trim() || undefined,
      qualification: form.qualification.trim() || undefined,
      experience: Number(form.experience) || 0,
      fee: isDoctor ? Number(form.fee) : undefined,
      procedures: treats ? form.procedures : person?.procedures,
      status: form.status,
      hours: form.hours,
    })
    toast.success(person ? `${name} updated` : `${name} added`)
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-3xl" icon={UserPlus} title={person ? `Edit ${person.name}` : isDoctor ? "Add doctor" : "Add staff"} description="Details, procedures and working hours" problem={problem} submit={person ? "Save changes" : isDoctor ? "Add doctor" : "Add staff"} onSubmit={save} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextInput label="Name" required placeholder="Full name" value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
        <Select label="Role" allowDeselect={false} data={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} value={form.role} onChange={(v) => v && set({ role: v as Role })} comboboxProps={inDialog} />
        <Select label="Branch" allowDeselect={false} data={branchList.map((b) => ({ value: b.id, label: b.name }))} value={form.branchId} onChange={(v) => v && set({ branchId: v })} comboboxProps={inDialog} />
        <TextInput label="Mobile number" required type="tel" placeholder="98765 43210" leftSection={<span className="text-xs">+91</span>} value={form.phone} onChange={(e) => set({ phone: e.currentTarget.value })} />
        <TextInput label="Email" type="email" placeholder="name@example.com" value={form.email} onChange={(e) => set({ email: e.currentTarget.value })} />
        <NumberInput label="Experience" suffix=" years" placeholder="0 years" min={0} max={60} allowDecimal={false} allowNegative={false} hideControls value={form.experience} onChange={(v) => set({ experience: v })} />
        <TextInput label="Speciality" placeholder={isDoctor ? "e.g. Clinical Dermatology" : "e.g. Laser Therapist"} value={form.speciality} onChange={(e) => set({ speciality: e.currentTarget.value })} />
        <TextInput label="Qualification" placeholder={isDoctor ? "e.g. MBBS, MD" : "Optional"} value={form.qualification} onChange={(e) => set({ qualification: e.currentTarget.value })} />
        {isDoctor && <NumberInput label="Consultation fee" required prefix="₹" placeholder="₹0" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={form.fee} onChange={(v) => set({ fee: v })} />}
        {person && <Select label="Status" allowDeselect={false} data={STATUSES} value={form.status} onChange={(v) => v && set({ status: v as Staff["status"] })} comboboxProps={inDialog} />}
      </div>
      {treats && <MultiSelect label="Procedures they do" searchable placeholder={form.procedures.length ? "" : "Choose procedures"} data={procedures.filter((p) => p.active || form.procedures.includes(p.id)).map((p) => ({ value: p.id, label: p.name }))} value={form.procedures} onChange={(v) => set({ procedures: v })} comboboxProps={inDialog} />}
      <section className="space-y-1.5">
        <p className="text-sm font-medium">Working hours</p>
        <HoursEditor modes={treats} value={form.hours} onChange={(hours) => set({ hours })} />
      </section>
    </FormDialog>
  )
}
