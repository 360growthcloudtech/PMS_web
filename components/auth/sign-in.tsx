"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { ArrowLeft, Eye, EyeOff, LogIn } from "lucide-react"
import { EmailCode, PinSteps } from "@/components/auth/pin-steps"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { ORGANISATION } from "@/lib/data"
import { hasPin } from "@/lib/pin"
import { signIn } from "@/lib/session"
import type { Staff } from "@/lib/types"
import { cn } from "@/lib/utils"
import desk from "@/public/login/desk.jpg"
import facial from "@/public/login/facial.jpg"
import treatment from "@/public/login/treatment.jpg"

const EMAIL_KEY = "pms-sign-in-email"
const savedEmail = () => localStorage.getItem(EMAIL_KEY) ?? ""
const never = () => () => {}

/** Photos in soft leaf shapes. */
function Photos() {
  const frame = "relative overflow-hidden shadow-2xl shadow-black/25 ring-4 ring-white/15"
  return (
    <aside className="relative flex overflow-hidden bg-linear-to-br from-[#1d3f73] via-[#1f6f93] to-[#6fae5c] text-white max-lg:h-52 lg:flex-col lg:justify-center lg:gap-10 lg:p-12 xl:p-16">
      <div className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 size-[28rem] rounded-full bg-lime-300/20 blur-3xl" />
      <div className="relative grid max-h-[36rem] min-h-0 w-full flex-1 gap-4 max-lg:absolute max-lg:inset-0 lg:grid-cols-[1.55fr_1fr] lg:grid-rows-2 lg:gap-5">
        <div className={cn(frame, "rounded-tl-[8rem] rounded-tr-3xl rounded-br-[8rem] rounded-bl-3xl max-lg:rounded-none max-lg:ring-0 lg:row-span-2")}>
          <Image src={facial} alt="" fill priority placeholder="blur" sizes="(min-width: 1024px) 34vw, 100vw" className="object-cover object-[38%_center] max-lg:object-[center_40%]" />
        </div>
        <div className={cn(frame, "rounded-tl-3xl rounded-tr-[5rem] rounded-br-3xl rounded-bl-[5rem] max-lg:hidden")}>
          <Image src={treatment} alt="" fill placeholder="blur" sizes="22vw" className="object-cover" />
        </div>
        <div className={cn(frame, "rounded-tl-[5rem] rounded-tr-3xl rounded-br-[5rem] rounded-bl-3xl max-lg:hidden")}>
          <Image src={desk} alt="" fill placeholder="blur" sizes="22vw" className="object-cover" />
        </div>
      </div>
      <div className="relative space-y-2 max-lg:hidden">
        <p className="text-4xl font-semibold tracking-tight text-balance xl:text-5xl">{ORGANISATION.tagline}</p>
        <p className="max-w-lg text-white/85">Appointments, patients, billing and pharmacy for every branch, in one place.</p>
      </div>
    </aside>
  )
}

/** One sign-in for everyone at the clinic: the email decides whose screens open. */
export function SignIn() {
  const router = useRouter()
  const { staff } = useClinicSetup()
  const saved = useSyncExternalStore(never, savedEmail, () => "")
  const [typed, setTyped] = useState<string>()
  const email = typed ?? saved
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [problem, setProblem] = useState<{ at: "email" | "password"; text: string } | null>(null)
  // The password was right. A browser can keep it, so one more step follows: the PIN, or a code by email for the super admin.
  const [next, setNext] = useState<{ person: Staff; step: "code" | "pin" } | null>(null)

  // Next.js keeps this page after leaving it. The next person must not find the password or the step of the last one.
  useEffect(
    () => () => {
      setNext(null)
      setPassword("")
      setShow(false)
    },
    []
  )

  const submit = () => {
    const person = staff.find((s) => s.email.toLowerCase() === email.trim().toLowerCase())
    if (!email.trim()) return setProblem({ at: "email", text: "Enter your email" })
    if (!person) return setProblem({ at: "email", text: "No staff member uses this email" })
    if (person.status === "Inactive") return setProblem({ at: "email", text: "This account is not active" })
    // There is no server to check a password yet, so any one is accepted.
    if (!password) return setProblem({ at: "password", text: "Enter your password" })
    if (remember) localStorage.setItem(EMAIL_KEY, person.email)
    else localStorage.removeItem(EMAIL_KEY)
    setNext({ person, step: person.role === "super_admin" ? "code" : "pin" })
  }
  const back = (text?: string) => {
    setNext(null)
    setPassword("")
    setProblem(text ? { at: "password", text } : null)
  }
  const open = (person: Staff) => {
    signIn(person.id)
    router.push(person.role === "doctor" ? "/super-admin/doctor-dashboard" : "/super-admin")
  }
  const issue = (at: "email" | "password") =>
    problem?.at === at && (
      <p id={`${at}-problem`} role="alert" className="text-[13px] text-destructive">
        {problem.text}
      </p>
    )
  const invalid = (at: "email" | "password") => ({ "aria-invalid": problem?.at === at, "aria-describedby": problem?.at === at ? `${at}-problem` : undefined })

  return (
    <main className="grid min-h-dvh bg-card max-lg:grid-rows-[auto_1fr] lg:grid-cols-[1.15fr_1fr]">
      <Photos />
      <div className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl border bg-white shadow-xs">
              <BrandLogo variant="mark" className="size-12" priority />
            </span>
            <span className="text-lg font-semibold" aria-hidden>
              {ORGANISATION.name}
            </span>
          </div>
          {next ? (
            <>
              {next.step === "code" ? (
                <EmailCode person={next.person} onDone={() => (hasPin(next.person.id) ? open(next.person) : setNext({ ...next, step: "pin" }))} />
              ) : (
                <PinSteps person={next.person} title={`Hello, ${next.person.name}`} hint="Type your PIN to finish" onDone={() => open(next.person)} onTooMany={() => back("Too many wrong PINs. Sign in again")} />
              )}
              <Button type="button" variant="ghost" className="-ml-3 text-muted-foreground" onClick={() => back()}>
                <ArrowLeft /> Back to email and password
              </Button>
            </>
          ) : (
            <form
              noValidate
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <div className="space-y-1.5">
                <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
                <p className="text-muted-foreground">Sign in with your email and password</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@skinfinityderma.in"
                  className="h-11"
                  value={email}
                  {...invalid("email")}
                  onChange={(e) => {
                    setTyped(e.target.value)
                    setProblem(null)
                  }}
                />
                {issue("email")}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    className="h-11 pr-11"
                    value={password}
                    {...invalid("password")}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setProblem(null)
                    }}
                  />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {issue("password")}
              </div>

              <Label className="flex w-fit items-center gap-2 font-normal text-muted-foreground">
                <Checkbox checked={remember} onCheckedChange={(on) => setRemember(on === true)} /> Remember my email
              </Label>

              <Button type="submit" size="lg" className="h-11 w-full">
                <LogIn /> Continue
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}
