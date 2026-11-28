"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { ChevronRight, Delete, Eye, EyeOff, Fingerprint, KeyRound, Loader2, MapPin, Stethoscope, Tablet } from "lucide-react"
import { AuthBrand, BackLink } from "@/components/auth/auth-shared"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { appointmentsOn, branches, CURRENT_USERS, doctors, getPatient, procedureName, TODAY } from "@/lib/data"
import { formatTime, initials } from "@/lib/format"

const DOCTOR = CURRENT_USERS.doctor
const TODAY_LIST = appointmentsOn(TODAY, "BR-MUM").filter((a) => a.doctorId === DOCTOR.id)

function EcgLine() {
  return (
    <svg viewBox="0 0 600 120" className="h-24 w-full" preserveAspectRatio="none" aria-hidden>
      <path
        d="M0 60 H120 L135 60 L145 30 L160 95 L172 15 L185 75 L195 60 H320 L335 60 L345 30 L360 95 L372 15 L385 75 L395 60 H600"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeDasharray="1000"
        className="animate-ecg text-emerald-300 drop-shadow-[0_0_8px_rgb(110_231_183/0.8)]"
      />
    </svg>
  )
}

function TodayPreview() {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-[radial-gradient(ellipse_at_top_left,#065f46,#022c22_55%,#01140f)] p-12 text-emerald-50 lg:flex">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.04)_1px,transparent_1px)] bg-[size:32px_32px]" />
      <AuthBrand subtitle="Doctor portal" className="relative" />
      <div className="relative space-y-6">
        <EcgLine />
        <div>
          <p className="text-sm text-emerald-300">Monday, 12 October</p>
          <h2 className="text-3xl font-semibold tracking-tight">Your day, ready before you are.</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            [TODAY_LIST.length, "patients today"],
            [TODAY_LIST.filter((a) => a.type === "Follow-up").length, "follow-ups"],
            [formatTime(TODAY_LIST[0]?.start ?? "10:00"), "first slot"],
          ].map(([v, l]) => (
            <div key={l as string} className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur">
              <p className="text-xl font-semibold tabular-nums">{v}</p>
              <p className="text-xs text-emerald-200/70">{l}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
          <p className="text-xs font-medium tracking-wider text-emerald-300 uppercase">First up</p>
          {TODAY_LIST.slice(0, 3).map((a) => {
            const p = getPatient(a.patientId)
            return (
              <div key={a.id} className="flex items-center gap-3 text-sm">
                <span className="w-16 font-mono text-xs text-emerald-200/70">{formatTime(a.start)}</span>
                <span className="flex-1 truncate">
                  {p?.name.split(" ")[0]} {p?.name.split(" ")[1]?.[0]}.
                </span>
                <span className="truncate text-xs text-emerald-200/70">{procedureName(a.procedureId)}</span>
              </div>
            )
          })}
          <p className="pt-1 text-[11px] text-emerald-200/50">Names are partially hidden until you sign in.</p>
        </div>
      </div>
      <p className="relative text-xs text-emerald-200/60">Notes, prescriptions and consents are saved with your name and a timestamp.</p>
    </div>
  )
}

function PinPad({ onDigit, onDelete }: { onDigit: (d: string) => void; onDelete: () => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <Button key={d} type="button" variant="outline" className="h-12 text-lg font-medium" onClick={() => onDigit(d)}>
          {d}
        </Button>
      ))}
      <Button type="button" variant="ghost" className="h-12" aria-label="Fingerprint">
        <Fingerprint />
      </Button>
      <Button type="button" variant="outline" className="h-12 text-lg font-medium" onClick={() => onDigit("0")}>
        0
      </Button>
      <Button type="button" variant="ghost" className="h-12" aria-label="Delete" onClick={onDelete}>
        <Delete />
      </Button>
    </div>
  )
}

export default function DoctorLoginPage() {
  const router = useRouter()
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [pin, setPin] = useState("")
  const [doctorId, setDoctorId] = useState(DOCTOR.id)
  const [centreId, setCentreId] = useState<string | null>(null)
  const centre = branches.find((b) => b.id === centreId)

  const go = () => {
    setLoading(true)
    window.setTimeout(() => router.push("/doctor"), 700)
  }
  const typePin = (next: string) => {
    setPin(next)
    if (next.length === 4) go()
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1fr_1.05fr]">
      <TodayPreview />
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <AuthBrand subtitle="Doctor portal" className="lg:hidden" />
          <BackLink className="ml-auto" />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-7 py-10">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Stethoscope className="size-3.5" /> Clinical staff
            </span>
            <h1 className="text-3xl font-semibold tracking-tight">Good afternoon, Doctor</h1>
            <p className="text-muted-foreground">Sign in to see your queue, patient charts and today&apos;s schedule.</p>
          </div>

          {!centre ? (
            <div key="centre" className="animate-in space-y-3 duration-300 fade-in slide-in-from-bottom-2">
              <p className="text-sm font-medium">Choose your centre</p>
              {branches.map((b) => (
                <button
                  key={b.id}
                  disabled={b.status !== "Active"}
                  onClick={() => setCentreId(b.id)}
                  className="group flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition hover:border-emerald-600 hover:bg-emerald-500/5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {b.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {b.name}, {b.city}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{b.status === "Active" ? b.address : "Opening soon"}</span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          ) : (
            <div key="signin" className="animate-in space-y-4 duration-300 fade-in slide-in-from-right-4">
              <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-3 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <MapPin className="size-4 text-emerald-600" />
                  <span className="font-medium">{centre.name}</span>
                  <span className="text-muted-foreground">· {centre.city}</span>
                </span>
                <button className="text-xs font-medium text-primary hover:underline" onClick={() => setCentreId(null)}>
                  Change
                </button>
              </div>
              <Tabs defaultValue="password">
                <TabsList className="w-full">
                  <TabsTrigger value="password">
                    <KeyRound /> Password
                  </TabsTrigger>
                  <TabsTrigger value="pin">
                    <Tablet /> Clinic tablet PIN
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="password" className="mt-4">
                  <form
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault()
                      go()
                    }}
                  >
                    <div className="space-y-2">
                      <Label htmlFor="email">Work email or staff ID</Label>
                      <Input id="email" className="h-11" defaultValue="meera.kapoor@skinfinityderma.in" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password">Password</Label>
                        <button type="button" className="text-xs text-primary hover:underline">
                          Forgot?
                        </button>
                      </div>
                      <div className="relative">
                        <Input id="password" type={show ? "text" : "password"} className="h-11 pr-10" defaultValue="demo-password" />
                        <button
                          type="button"
                          onClick={() => setShow(!show)}
                          aria-label={show ? "Hide password" : "Show password"}
                          className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </div>
                    <Label className="flex items-center gap-2 font-normal text-muted-foreground">
                      <Checkbox defaultChecked /> Trust this device for 30 days
                    </Label>
                    <Button type="submit" size="lg" className="h-11 w-full bg-emerald-700 text-white hover:bg-emerald-800" disabled={loading}>
                      {loading ? <Loader2 className="animate-spin" /> : <Stethoscope />} {loading ? "Opening your day…" : "Sign in"}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="pin" className="mt-4 space-y-5">
                  <p className="text-sm text-muted-foreground">For shared tablets in consultation rooms. Pick your name and enter your 4-digit PIN.</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {doctors
                      .filter((d) => d.branchId === centre.id)
                      .map((d) => (
                        <button
                          key={d.id}
                          onClick={() => setDoctorId(d.id)}
                          className={`flex min-w-24 flex-col items-center gap-1.5 rounded-xl border p-3 text-center text-xs transition ${
                            doctorId === d.id ? "border-emerald-600 bg-emerald-500/10" : "hover:bg-muted"
                          }`}
                        >
                          <Avatar>
                            <AvatarFallback className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">{initials(d.name)}</AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{d.name.replace("Dr. ", "")}</span>
                        </button>
                      ))}
                  </div>
                  <div
                    tabIndex={0}
                    role="group"
                    aria-label={`PIN, ${pin.length} of 4 digits entered`}
                    onKeyDown={(e) => {
                      if (/^\d$/.test(e.key) && pin.length < 4) typePin(pin + e.key)
                      if (e.key === "Backspace") setPin(pin.slice(0, -1))
                    }}
                    className="flex justify-center gap-4 rounded-lg py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`size-4 rounded-full border-2 transition ${i < pin.length ? "scale-110 border-emerald-600 bg-emerald-600" : "border-muted-foreground/40"}`}
                      />
                    ))}
                  </div>
                  <PinPad onDigit={(d) => pin.length < 4 && typePin(pin + d)} onDelete={() => setPin(pin.slice(0, -1))} />
                  {loading && (
                    <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" /> Unlocking…
                    </p>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
        <p className="text-center text-xs text-muted-foreground">Therapists, counsellors and pharmacists use this sign-in too.</p>
      </div>
    </main>
  )
}
