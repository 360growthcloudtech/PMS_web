"use client"

import { useState } from "react"
import { Save, ShieldCheck, Star, Stethoscope } from "lucide-react"
import { toast } from "sonner"
import { ChangePassword, ChangePin } from "@/components/auth/change-login"
import { useCurrentUser } from "@/components/current-user"
import { HoursEditor } from "@/components/hours-editor"
import { PageHeader } from "@/components/page-header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { accessOf, saveAccess, useClinicSettings } from "@/components/use-clinic-settings"
import { saveStaff, useClinicSetup } from "@/components/use-clinic-setup"
import { STAFF_ALERTS, type StaffAccess } from "@/lib/access"
import { branches, branchName, ORGANISATION, priceAt } from "@/lib/data"
import { formatINR, initials, ROLE_LABELS } from "@/lib/format"
import { hoursProblem } from "@/lib/schedule"

function Field({ id, label, ...input }: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...input} />
    </div>
  )
}

function SwitchRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Label className="flex items-center justify-between gap-3 font-normal">
      <div>
        <p className="font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </Label>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="text-right font-medium text-foreground">{children}</span>
    </div>
  )
}

/** The signed-in person's own profile. Doctors also set their availability, procedures and fee here. */
export function ProfilePage() {
  const user = useCurrentUser()
  const { staff, procedures } = useClinicSetup()
  const { access: allAccess } = useClinicSettings()
  const person = staff.find((s) => s.id === user.id)!
  const isDoctor = person.role === "doctor"

  const [form, setForm] = useState({
    name: person.name,
    email: person.email,
    phone: person.phone,
    speciality: person.speciality ?? "",
    qualification: person.qualification ?? "",
    fee: String(person.fee ?? ""),
    hours: person.hours,
    procedures: person.procedures ?? [],
  })
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const access = accessOf(person, allAccess)
  const [alerts, setAlerts] = useState(access.alerts)
  const [twoFa, setTwoFa] = useState(true)
  const [dailyDigest, setDailyDigest] = useState(true)
  const [lowStockAlerts, setLowStockAlerts] = useState(true)

  const email = form.email.trim()
  const digits = form.phone.replace(/^\s*\+91/, "").replace(/\D/g, "")
  const hoursIssue = isDoctor ? hoursProblem(form.hours) : undefined
  const problem = !form.name.trim()
    ? "Enter your name"
    : !/^\S+@\S+\.\S+$/.test(email)
      ? "Check the email address"
      : staff.some((s) => s.id !== person.id && s.email.toLowerCase() === email.toLowerCase())
        ? "Another staff member uses this email"
        : digits.length !== 10
          ? "Enter a 10-digit mobile number"
          : isDoctor && !(Number(form.fee) > 0)
            ? "Enter the consultation fee"
            : hoursIssue

  const save = () => {
    saveStaff({
      ...person,
      name: form.name.trim(),
      email,
      phone: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
      ...(isDoctor && {
        speciality: form.speciality.trim() || undefined,
        qualification: form.qualification.trim() || undefined,
        fee: Number(form.fee),
        hours: form.hours,
        procedures: form.procedures,
      }),
    })
    if (isDoctor) saveAccess(person.id, { ...access, alerts })
    toast.success("Profile updated")
  }

  return (
    <>
      <PageHeader
        title="My Profile"
        description={isDoctor ? "Your details, when you can be booked, and what patients see when booking online." : "Manage your account details, branch access, and security preferences."}
        actions={
          <>
            {problem && <span className="text-sm text-destructive">{problem}</span>}
            <Button disabled={!!problem} onClick={save}>
              <Save /> Save changes
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        <Card className="self-start">
          <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
            <Avatar className="size-20 rounded-2xl">
              <AvatarFallback className="rounded-2xl bg-primary/10 text-xl font-semibold text-primary">{initials(form.name)}</AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-lg font-semibold">{form.name}</h2>
              <p className="text-sm text-muted-foreground">
                {isDoctor ? form.speciality || ROLE_LABELS.doctor : user.subtitle} · {ORGANISATION.name}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Badge variant="secondary" className="gap-1">
                {isDoctor ? <Stethoscope className="size-3.5 text-primary" /> : <ShieldCheck className="size-3.5 text-primary" />} {ROLE_LABELS[person.role]}
              </Badge>
              <Badge variant="outline">{user.branchId === "all" ? `All ${branches.length} branches` : branchName(user.branchId)}</Badge>
            </div>
            <div className="w-full space-y-2 border-t pt-4 text-left text-xs text-muted-foreground">
              {isDoctor ? (
                <>
                  <Fact label="Qualification">{form.qualification || "—"}</Fact>
                  <Fact label="Experience">{person.experience} years</Fact>
                  <Fact label="Consultation fee">{formatINR(Number(form.fee) || 0)}</Fact>
                  <Fact label="Patient rating">
                    <span className="inline-flex items-center gap-1">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" /> {person.rating || "New"}
                    </span>
                  </Fact>
                </>
              ) : (
                <Fact label="Organisation GSTIN">
                  <span className="font-mono">{ORGANISATION.gstin}</span>
                </Fact>
              )}
              <Fact label="2FA Protection">{twoFa ? "Enabled" : "Disabled"}</Fact>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>Contact information used for system alerts and audit logs. You sign in with this email.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field id="profile-name" label="Full name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
              <Field id="profile-role" label="Designation" readOnly value={isDoctor ? ROLE_LABELS.doctor : user.subtitle} className="bg-muted/40" />
              <Field id="profile-email" label="Email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
              <Field id="profile-phone" label="Mobile number" type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
              {isDoctor && (
                <>
                  <Field id="profile-speciality" label="Speciality" value={form.speciality} onChange={(e) => set({ speciality: e.target.value })} />
                  <Field id="profile-qualification" label="Qualification" value={form.qualification} onChange={(e) => set({ qualification: e.target.value })} />
                  <Field id="profile-fee" label="Consultation fee (₹)" type="number" min={0} value={form.fee} onChange={(e) => set({ fee: e.target.value })} />
                </>
              )}
            </CardContent>
          </Card>

          {isDoctor && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Weekly availability</CardTitle>
                  <CardDescription>{hoursIssue || "Patients and the front desk can book you in these hours"}</CardDescription>
                </CardHeader>
                <CardContent>
                  <HoursEditor modes value={form.hours} onChange={(hours) => set({ hours })} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Procedures offered &amp; fees</CardTitle>
                  <CardDescription>Tick what you do. Prices are set under Treatments.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2">
                  {procedures
                    .filter((p) => p.active)
                    .map((p) => (
                      <Label key={p.id} className="flex items-center gap-3 rounded-lg border p-3 font-normal">
                        <Checkbox checked={form.procedures.includes(p.id)} onCheckedChange={(on) => set({ procedures: on ? [...form.procedures, p.id] : form.procedures.filter((id) => id !== p.id) })} />
                        <span className="flex-1">
                          <span className="block text-sm font-medium">{p.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {p.category} · {p.duration} min
                          </span>
                        </span>
                        <span className="text-sm tabular-nums">{formatINR(priceAt(p, person.branchId))}</span>
                      </Label>
                    ))}
                </CardContent>
              </Card>
            </>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Security &amp; Notifications</CardTitle>
              <CardDescription>{isDoctor ? "Control 2FA login verification and what you are told about" : "Control 2FA login verification and daily management digests"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <ChangePassword />
                <ChangePin />
              </div>
              <SwitchRow label="Two-factor authentication (2FA)" hint="Require OTP verification when signing in from a new device" checked={twoFa} onChange={setTwoFa} />
              {isDoctor ? (
                (Object.keys(STAFF_ALERTS) as (keyof StaffAccess["alerts"])[]).map((k) => (
                  <SwitchRow key={k} label={STAFF_ALERTS[k].label} hint={STAFF_ALERTS[k].hint} checked={alerts[k] !== "off"} onChange={(on) => setAlerts({ ...alerts, [k]: on ? "own" : "off" })} />
                ))
              ) : (
                <>
                  <SwitchRow label="Daily group collection digest" hint="Receive end-of-day revenue summary across all branches" checked={dailyDigest} onChange={setDailyDigest} />
                  <SwitchRow label="Critical low-stock & expiry alerts" hint="Instant alert when pharmacy items hit reorder level" checked={lowStockAlerts} onChange={setLowStockAlerts} />
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
