"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import dayjs from "dayjs"
import { Checkbox, NumberInput, Select, TagsInput, Textarea, TextInput } from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { Cake, Camera, CircleAlert, CircleCheck, HeartPulse, Link2, MapPin, MessageSquareText, Pencil, Plus, Trash2, UserRound, UserPlus, Users, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { registerPatient, updatePatient, usePatients } from "@/components/use-patients"
import { branches, branchName, getBranch, isBirthdayInCurrentMonth, TODAY } from "@/lib/data"
import { pad } from "@/lib/data/seed"
import { allergyList, allergyText, COMMON_ALLERGIES, MEDICAL_HISTORY } from "@/lib/medical"
import type { Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
const LANGUAGES = ["English", "Hindi", "Marathi", "Kannada", "Tamil", "Telugu", "Bengali", "Gujarati", "Punjabi"]
const SOURCES: Patient["source"][] = ["Walk-in", "Referral", "Instagram", "Google", "Online Link", "QR Code"]
const GROUPS = ["VIP", "Package holder", "Hair", "Aesthetic", "Laser", "Sensitive skin", "Corporate", "First visit"]
const RELATIONS = ["Spouse", "Parent", "Child", "Sibling", "Guardian", "Other"]
const MESSAGES = [
  { key: "Appointment reminders", hint: "Booking confirmation and a reminder before each visit" },
  { key: "Bills and payments", hint: "Receipts, dues and payment links" },
  { key: "Follow-up care", hint: "After-care instructions and next-visit nudges" },
  { key: "Birthday wishes", hint: "A greeting with the birthday privilege" },
  { key: "Offers and news", hint: "Seasonal packages and clinic updates" },
]

const EMPTY = {
  photo: "",
  abhaId: "",
  abhaLinked: false,
  name: "",
  uhid: null as string | null,
  phone: "",
  altPhone: null as string | null,
  email: "",
  sms: true,
  emails: true,
  abhaInvite: false,
  gender: null as Patient["gender"] | null,
  ageMode: false,
  dob: null as string | null,
  age: "" as number | string,
  bloodGroup: null as string | null,
  language: "English",
  occupation: "",
  groups: [] as string[],
  source: "Walk-in" as Patient["source"],
  branchId: null as string | null,
  address: "",
  pincode: "",
  city: "",
  family: [] as { name: string; relation: string; phone: string }[],
  history: [] as string[],
  allergies: [] as string[],
  messages: MESSAGES.slice(0, 4).map((m) => m.key),
}
type Form = typeof EMPTY

const digitsOf = (v: string) => v.replace(/\D/g, "")
/** Ten-digit mobile from anything typed or pasted, with or without +91. */
const mobileOf = (v: string) => {
  const d = digitsOf(v)
  return d.length > 10 ? d.replace(/^(91|0)/, "").slice(0, 10) : d
}
const showMobile = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d)
const formOf = (p: Patient): Form => ({
  ...EMPTY,
  photo: p.photo ?? "",
  abhaId: p.abhaId ?? "",
  abhaLinked: !!p.abhaId,
  name: p.name,
  uhid: p.uhid,
  phone: mobileOf(p.phone),
  altPhone: p.altPhone ? mobileOf(p.altPhone) : null,
  email: p.email,
  sms: p.notify?.sms ?? true,
  emails: p.notify?.email ?? true,
  gender: p.gender,
  ageMode: !p.dob && p.age > 0,
  dob: p.dob || null,
  age: p.age || "",
  bloodGroup: p.bloodGroup || null,
  language: p.language ?? "English",
  occupation: p.occupation ?? "",
  groups: p.tags,
  source: p.source,
  branchId: p.branchId,
  address: p.address ?? "",
  pincode: p.pincode ?? "",
  city: p.city,
  family: p.family ?? [],
  history: p.medicalHistory ?? [],
  allergies: allergyList(p.allergies),
  messages: p.notify?.messages ?? EMPTY.messages,
})
const validMobile = (d: string) => /^[6-9]\d{9}$/.test(d)
const validAbha = (v: string) => digitsOf(v).length === 14 || /^[\w.]{3,}@(abdm|sbx)$/i.test(v.trim())

function parseDob(text: string) {
  const m = text.trim().match(/^(\d{1,2})[\s/.-]+(\d{1,2})[\s/.-]+(\d{4})$/) ?? text.trim().match(/^(\d{2})(\d{2})(\d{4})$/)
  if (!m) return null
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
  return dayjs(iso).format("YYYY-MM-DD") === iso ? iso : null
}

function validate(f: Form, uhid: string, patients: Patient[]) {
  const e: Partial<Record<"name" | "phone" | "altPhone" | "email" | "gender" | "pincode" | "uhid", string>> = {}
  if (!f.name.trim()) e.name = "Enter the patient's name"
  if (!f.phone) e.phone = "Enter a mobile number"
  else if (!validMobile(f.phone)) e.phone = "Enter a valid 10-digit mobile"
  if (f.altPhone && !validMobile(f.altPhone)) e.altPhone = "Enter a valid 10-digit mobile"
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Check the email address"
  if (!f.gender) e.gender = "Choose one"
  if (f.pincode && !/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = "6 digits"
  if (!uhid) e.uhid = "Enter an ID"
  else if (patients.some((p) => p.uhid === uhid)) e.uhid = "Already in use"
  return e
}

// Mantine's own stylesheet wins over plain utilities, hence the "!".
const field = { size: "sm" as const, classNames: { label: "mb-1! text-xs! font-medium! text-muted-foreground!", error: "mt-1! text-xs!" } }
const inDialog = { withinPortal: false, shadow: "md" as const }

function Section({ icon: Icon, title, hint, children }: { icon: typeof Users; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-b px-6 py-5 last:border-b-0">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-primary" /> {title}
        {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
      </h3>
      {children}
    </section>
  )
}

/** Registers a new patient, or edits `patient` when one is given. */
export function RegisterPatientDialog({ defaultBranch, base, patient: editing, children }: { defaultBranch: string; base: string; patient?: Patient; children: React.ReactNode }) {
  const router = useRouter()
  const all = usePatients()
  const patients = all.filter((p) => p.id !== editing?.id)
  const [open, setOpen] = useState(false)
  // Kept outside the dialog's content, so an accidental click outside loses nothing.
  const [form, setForm] = useState<Form>(EMPTY)
  const [tab, setTab] = useState<"profile" | "communications">("profile")
  const [tried, setTried] = useState(false)
  const [editingId, setEditingId] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }))

  const branchId = form.branchId ?? (defaultBranch === "all" ? branches[0].id : defaultBranch)
  const uhid = form.uhid ?? `SFD${getBranch(branchId)?.code}${pad(10421 + patients.length * 7, 6)}`
  const errors = tried ? validate(form, uhid.trim(), patients) : {}
  const duplicate = form.phone.length === 10 ? patients.find((p) => digitsOf(p.phone).endsWith(form.phone)) : undefined
  const abhaValid = validAbha(form.abhaId)

  const reset = () => {
    setForm(EMPTY)
    setTab("profile")
    setTried(false)
    setEditingId(false)
  }

  const save = () => {
    setTried(true)
    if (duplicate || Object.keys(validate(form, uhid.trim(), patients)).length) {
      setTab("profile")
      // Wait for the messages to render, then go to the first one.
      requestAnimationFrame(() => {
        const first = body.current?.querySelector<HTMLElement>("input[aria-invalid=true], input[data-invalid=true], button[data-error=true], [data-duplicate]")
        first?.scrollIntoView({ block: "center" })
        first?.focus({ preventScroll: true })
      })
      return
    }
    const dob = form.ageMode ? "" : (form.dob ?? "")
    const details = {
      uhid: uhid.trim(),
      name: form.name.trim(),
      photo: form.photo || undefined,
      gender: form.gender!,
      age: form.ageMode ? Number(form.age) || 0 : dob ? dayjs(TODAY).diff(dob, "year") : 0,
      dob,
      phone: `+91 ${showMobile(form.phone)}`,
      altPhone: form.altPhone ? `+91 ${showMobile(form.altPhone)}` : undefined,
      email: form.email.trim(),
      branchId,
      city: form.city.trim(),
      address: form.address.trim() || undefined,
      pincode: form.pincode || undefined,
      bloodGroup: form.bloodGroup ?? "",
      language: form.language,
      occupation: form.occupation.trim() || undefined,
      abhaId: form.abhaLinked ? form.abhaId.trim() : undefined,
      family: form.family.filter((m) => m.name.trim()),
      medicalHistory: form.history,
      notify: { sms: form.sms, email: form.emails, messages: form.messages },
      source: form.source,
      tags: form.groups,
      allergies: allergyText(form.allergies),
    }
    if (editing) {
      updatePatient(editing.id, details)
      toast.success("Profile updated", { description: details.name })
      setOpen(false)
      reset()
      return
    }
    const patient: Patient = {
      ...details,
      id: `P-NEW-${patients.length + 1}`,
      registeredOn: TODAY,
      lastVisit: TODAY,
      loyaltyPoints: 0,
      pendingDue: 0,
      totalSpent: 0,
      visits: 0,
      status: "Active",
    }
    registerPatient(patient)
    toast.success(`${patient.name} registered`, {
      description: `Patient ID ${patient.uhid}`,
      action: { label: "View profile", onClick: () => router.push(`${base}/patients/${patient.id}`) },
    })
    setOpen(false)
    reset()
  }

  const setMember = (i: number, patch: Partial<Form["family"][number]>) => set({ family: form.family.map((m, x) => (x === i ? { ...m, ...patch } : m)) })

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o && editing) setForm(formOf(editing))
        setOpen(o)
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl md:h-[860px]">
        <header className="flex shrink-0 flex-wrap items-center gap-3 border-b bg-muted/50 px-5 py-3 md:pr-12">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <UserPlus className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1 space-y-1 max-md:pr-8">
            <DialogTitle className="font-semibold">{editing ? "Edit profile" : "Register new patient"}</DialogTitle>
            <DialogDescription className="text-xs">{branchName(branchId)} · only name, mobile and gender are required</DialogDescription>
          </div>
          <div role="group" aria-label="Form section" className="flex overflow-hidden rounded-md border bg-card max-md:w-full max-md:*:flex-1">
            {(["profile", "communications"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className={cn("h-8 border-r px-4 text-[13px]! text-muted-foreground capitalize! outline-none last:border-r-0 hover:bg-muted focus-visible:bg-muted", tab === t && "bg-slate-600 text-white hover:bg-slate-600 focus-visible:bg-slate-700")}
              >
                {t}
              </button>
            ))}
          </div>
        </header>

        <div ref={body} className="grid min-h-0 flex-1 content-start overflow-y-auto md:grid-cols-[248px_1fr] md:content-stretch md:overflow-hidden">
          {/* Identity */}
          <aside className="flex flex-col items-center gap-5 border-b bg-muted/40 p-5 md:overflow-y-auto md:border-r md:border-b-0">
            <div className="relative">
              <label
                className="group grid size-28 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-primary/35 bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                title={form.photo ? "Change photo" : "Add photo"}
              >
                {form.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local file preview, nothing to optimise
                  <img src={form.photo} alt="Patient" className="size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-xs font-medium">
                    <Camera className="size-6" /> Add photo
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Patient photo"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ""
                    if (!file) return
                    if (!file.type.startsWith("image/")) return void toast.error("Choose an image file")
                    set({ photo: URL.createObjectURL(file) })
                  }}
                />
              </label>
              {form.photo && (
                <button type="button" aria-label="Remove photo" onClick={() => set({ photo: "" })} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full border bg-card shadow-xs hover:text-destructive">
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="w-full space-y-1 text-center">
              <p className={cn("truncate font-semibold", !form.name.trim() && "text-muted-foreground")}>{form.name.trim() || "New patient"}</p>
              {editingId ? (
                <TextInput {...field} size="xs" aria-label="Patient ID" autoFocus value={uhid} error={errors.uhid} onChange={(e) => set({ uhid: e.currentTarget.value.toUpperCase() })} onBlur={() => !errors.uhid && setEditingId(false)} />
              ) : (
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  ID <span className="font-mono text-foreground">{uhid}</span>
                  <button type="button" aria-label="Edit patient ID" data-error={!!errors.uhid} onClick={() => setEditingId(true)} className="rounded p-0.5 text-primary hover:bg-primary/10">
                    <Pencil className="size-3" />
                  </button>
                </p>
              )}
              {!editingId && errors.uhid && <p className="text-xs text-destructive">{errors.uhid}</p>}
            </div>

            <div className="w-full space-y-2 rounded-xl border bg-card p-3">
              <TextInput
                {...field}
                label="ABHA ID"
                placeholder="14-digit number"
                value={form.abhaId}
                readOnly={form.abhaLinked}
                onChange={(e) => {
                  const v = e.currentTarget.value
                  // Group a number as 12-3456-7890-1234; leave an address such as name@abdm alone.
                  set({ abhaId: /^[\d-]*$/.test(v) ? digitsOf(v).slice(0, 14).replace(/^(\d{2})(?=\d)/, "$1-").replace(/-(\d{4})(?=\d)/, "-$1-").replace(/-(\d{4})(\d+)$/, "-$1-$2") : v })
                }}
              />
              {form.abhaLinked ? (
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                    <CircleCheck className="size-4" /> Linked
                  </span>
                  <button type="button" className="text-xs! text-muted-foreground hover:text-foreground hover:underline" onClick={() => set({ abhaLinked: false })}>
                    Unlink
                  </button>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="w-full" disabled={!abhaValid} onClick={() => set({ abhaLinked: true, abhaInvite: false })}>
                  <Link2 /> Link
                </Button>
              )}
            </div>
          </aside>

          {tab === "profile" ? (
            <div className="md:overflow-y-auto">
              <Section icon={UserRound} title="Personal details">
                <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <TextInput {...field} label="Patient name" required placeholder="Full name" value={form.name} error={errors.name} onChange={(e) => set({ name: e.currentTarget.value })} />
                  <div className="space-y-2">
                    <TextInput
                      {...field}
                      label="Mobile number"
                      required
                      type="tel"
                      placeholder="98765 43210"
                      leftSection={<span className="text-xs text-muted-foreground">+91</span>}
                      rightSection={
                        form.altPhone === null && (
                          <button type="button" aria-label="Add another number" title="Add another number" onClick={() => set({ altPhone: "" })} className="grid size-6 place-items-center rounded-md text-primary hover:bg-primary/10">
                            <Plus className="size-4" />
                          </button>
                        )
                      }
                      value={showMobile(form.phone)}
                      error={errors.phone}
                      onChange={(e) => set({ phone: mobileOf(e.currentTarget.value) })}
                    />
                    {form.altPhone !== null && (
                      <TextInput
                        {...field}
                        aria-label="Second mobile number"
                        type="tel"
                        placeholder="Second number"
                        leftSection={<span className="text-xs text-muted-foreground">+91</span>}
                        rightSection={
                          <button type="button" aria-label="Remove second number" onClick={() => set({ altPhone: null })} className="grid size-6 place-items-center rounded-md text-muted-foreground hover:text-destructive">
                            <X className="size-3.5" />
                          </button>
                        }
                        value={showMobile(form.altPhone)}
                        error={errors.altPhone}
                        onChange={(e) => set({ altPhone: mobileOf(e.currentTarget.value) })}
                      />
                    )}
                    <Checkbox size="xs" label="SMS notifications" checked={form.sms} onChange={(e) => set({ sms: e.currentTarget.checked })} />
                    {!form.abhaLinked && <Checkbox size="xs" label="Send ABHA ID creation link" checked={form.abhaInvite} onChange={(e) => set({ abhaInvite: e.currentTarget.checked })} />}
                  </div>
                  <div className="space-y-2">
                    <TextInput {...field} label="Email address" type="email" placeholder="name@example.com" value={form.email} error={errors.email} onChange={(e) => set({ email: e.currentTarget.value })} />
                    <Checkbox size="xs" label="Email notifications" checked={form.emails} onChange={(e) => set({ emails: e.currentTarget.checked })} />
                  </div>

                  {duplicate && (
                    <div data-duplicate tabIndex={-1} role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs outline-none sm:col-span-2 lg:col-span-3">
                      <CircleAlert className="size-4 shrink-0 text-destructive" />
                      <p className="flex-1">
                        <b className="font-semibold">This mobile is already registered</b> to {duplicate.name} ({duplicate.uhid}, {branchName(duplicate.branchId)}).
                      </p>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`${base}/patients/${duplicate.id}`} onClick={() => setOpen(false)}>
                          Open profile
                        </Link>
                      </Button>
                    </div>
                  )}

                  <fieldset>
                    <legend className="mb-1 text-xs leading-[19px]! font-medium text-muted-foreground">
                      Gender <span className="text-destructive">*</span>
                    </legend>
                    <div className={cn("grid h-9 grid-cols-3 overflow-hidden rounded-lg border bg-card", errors.gender && "border-destructive")}>
                      {(["Female", "Male", "Other"] as const).map((g) => (
                        <label key={g} className="grid cursor-pointer place-items-center border-r text-[13px] text-muted-foreground transition-colors last:border-r-0 hover:bg-muted has-checked:bg-primary has-checked:font-medium has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset">
                          <input type="radio" name="register-gender" className="sr-only" data-invalid={!!errors.gender} checked={form.gender === g} onChange={() => set({ gender: g })} />
                          {g}
                        </label>
                      ))}
                    </div>
                    {errors.gender && <p className="mt-1 text-xs text-destructive">{errors.gender}</p>}
                  </fieldset>

                  <div className="grid grid-cols-[1.35fr_1fr] gap-3">
                    <div>
                      <div className="mb-1 flex h-[19px] items-center gap-1 text-xs">
                        {[false, true].map((mode) => (
                          <button
                            key={String(mode)}
                            type="button"
                            aria-pressed={form.ageMode === mode}
                            onClick={() => set({ ageMode: mode })}
                            className={cn("rounded px-1.5 text-xs! font-medium! text-primary hover:underline", form.ageMode === mode && "bg-muted text-muted-foreground no-underline!")}
                          >
                            {mode ? "Age" : "DOB"}
                          </button>
                        ))}
                      </div>
                      {form.ageMode ? (
                        <NumberInput {...field} aria-label="Age in years" placeholder="Years" min={0} max={120} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={form.age} onChange={(v) => set({ age: v })} />
                      ) : (
                        <DateInput
                          {...field}
                          aria-label="Date of birth"
                          placeholder="DD/MM/YYYY"
                          valueFormat="DD/MM/YYYY"
                          dateParser={parseDob}
                          defaultLevel="decade"
                          defaultDate="1995-01-01"
                          maxDate={TODAY}
                          minDate="1900-01-01"
                          value={form.dob}
                          onChange={(v) => set({ dob: v })}
                          popoverProps={{ withinPortal: false }}
                        />
                      )}
                    </div>
                    <Select {...field} label="Blood group" placeholder="Select" clearable data={BLOOD_GROUPS} value={form.bloodGroup} onChange={(v) => set({ bloodGroup: v })} comboboxProps={inDialog} />
                  </div>
                  <Select {...field} label="Language preference" allowDeselect={false} data={LANGUAGES.map((l) => ({ value: l, label: l === "English" ? "English (default)" : l }))} value={form.language} onChange={(v) => v && set({ language: v })} comboboxProps={inDialog} />

                  {!form.ageMode && form.dob && isBirthdayInCurrentMonth(form.dob) && (
                    <p className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs sm:col-span-2 lg:col-span-3">
                      <Cake className="size-4 shrink-0 text-rose-500" /> Birthday this month. Welcome them with the Skinfinity Birthday Privilege offer.
                    </p>
                  )}

                  <TextInput {...field} label="Occupation" placeholder="e.g. Teacher" value={form.occupation} onChange={(e) => set({ occupation: e.currentTarget.value })} />
                  <TagsInput {...field} label="Groups" placeholder={form.groups.length ? "" : "Add to a group"} data={GROUPS} value={form.groups} onChange={(v) => set({ groups: v })} comboboxProps={inDialog} />
                  <Select {...field} label="Referred by" allowDeselect={false} data={SOURCES.includes(form.source) ? SOURCES : [...SOURCES, form.source]} value={form.source} onChange={(v) => v && set({ source: v as Patient["source"] })} comboboxProps={inDialog} />
                </div>
              </Section>

              <Section icon={MapPin} title="Address">
                <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-6">
                  <Textarea {...field} className="sm:col-span-2 lg:col-span-6" label="Street address" placeholder="House, street, area" autosize minRows={1} maxRows={4} value={form.address} onChange={(e) => set({ address: e.currentTarget.value })} />
                  <TextInput {...field} className="lg:col-span-2" label="Pincode" inputMode="numeric" placeholder="400050" value={form.pincode} error={errors.pincode} onChange={(e) => set({ pincode: digitsOf(e.currentTarget.value).slice(0, 6) })} />
                  <TextInput {...field} className="lg:col-span-2" label="City" placeholder="City" value={form.city} onChange={(e) => set({ city: e.currentTarget.value })} />
                  <Select {...field} className="lg:col-span-2" label="Home branch" allowDeselect={false} data={branches.filter((b) => b.status === "Active").map((b) => ({ value: b.id, label: b.name }))} value={branchId} onChange={(v) => set({ branchId: v })} comboboxProps={inDialog} />
                </div>
              </Section>

              <Section icon={Users} title="Family members">
                {form.family.map((m, i) => (
                  <div key={i} className="grid items-end gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-[1.4fr_1fr_1.2fr_auto]">
                    <TextInput {...field} label="Name" value={m.name} onChange={(e) => setMember(i, { name: e.currentTarget.value })} />
                    <Select {...field} label="Relation" allowDeselect={false} data={RELATIONS} value={m.relation} onChange={(v) => v && setMember(i, { relation: v })} comboboxProps={inDialog} />
                    <TextInput {...field} label="Mobile" type="tel" placeholder="Optional" value={showMobile(m.phone)} onChange={(e) => setMember(i, { phone: mobileOf(e.currentTarget.value) })} />
                    <Button variant="ghost" size="icon" aria-label={`Remove family member ${i + 1}`} onClick={() => set({ family: form.family.filter((_, x) => x !== i) })}>
                      <Trash2 />
                    </Button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => set({ family: [...form.family, { name: "", relation: "Spouse", phone: "" }] })}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed text-[13px]! font-medium! text-primary transition-colors outline-none hover:border-primary hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Plus className="size-4" /> Add family member
                </button>
              </Section>

              <Section icon={HeartPulse} title="Medical profile">
                <div className="grid items-start gap-4 lg:grid-cols-2">
                  <TagsInput {...field} label="Personal medical history" placeholder={form.history.length ? "" : "Click to add"} data={MEDICAL_HISTORY} value={form.history} onChange={(v) => set({ history: v })} comboboxProps={inDialog} />
                  <TagsInput {...field} label="Known allergies" placeholder={form.allergies.length ? "" : "Click to add"} data={COMMON_ALLERGIES} value={form.allergies} onChange={(v) => set({ allergies: v })} comboboxProps={inDialog} />
                </div>
              </Section>
            </div>
          ) : (
            <div className="md:overflow-y-auto">
              <Section icon={MessageSquareText} title="How to reach them">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "SMS", detail: form.phone ? `+91 ${showMobile(form.phone)}` : "No mobile added yet", checked: form.sms, change: (v: boolean) => set({ sms: v }) },
                    { label: "Email", detail: form.email || "No email added yet", checked: form.emails, change: (v: boolean) => set({ emails: v }) },
                  ].map((c) => (
                    <div key={c.label} className="rounded-lg border bg-card p-3">
                      <Checkbox size="sm" label={c.label} description={c.detail} checked={c.checked} onChange={(e) => c.change(e.currentTarget.checked)} />
                    </div>
                  ))}
                </div>
              </Section>
              <Section icon={CircleCheck} title="What to send">
                <div className="divide-y rounded-lg border bg-card">
                  {MESSAGES.map((m) => (
                    <div key={m.key} className="p-3">
                      <Checkbox
                        size="sm"
                        label={m.key}
                        description={m.hint}
                        disabled={!form.sms && !form.emails}
                        checked={form.messages.includes(m.key)}
                        onChange={(e) => set({ messages: e.currentTarget.checked ? [...form.messages, m.key] : form.messages.filter((k) => k !== m.key) })}
                      />
                    </div>
                  ))}
                </div>
              </Section>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2 border-t bg-card px-5 py-3">
          {Object.keys(errors).length > 0 && (
            <p role="alert" className="mr-auto flex items-center gap-1.5 text-xs text-destructive">
              <CircleAlert className="size-4" /> Check the highlighted fields
            </p>
          )}
          <Button
            variant="outline"
            onClick={() => {
              setOpen(false)
              reset()
            }}
          >
            Cancel
          </Button>
          <Button onClick={save}>{editing ? "Save changes" : "Save patient"}</Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
