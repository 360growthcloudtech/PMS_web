"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { CalendarCheck, Gift, Loader2, Mail, MessageCircle, ShieldCheck, Smartphone, Sparkles, Star } from "lucide-react"
import { toast } from "sonner"
import { AuthBrand, BackLink, useCountdown } from "@/components/auth/auth-shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

function FloatingCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("absolute rounded-2xl border border-white/40 bg-white/80 p-4 text-zinc-900 shadow-xl backdrop-blur-md", className)}>{children}</div>
}

function Showcase() {
  return (
    <div className="relative hidden overflow-hidden bg-gradient-to-br from-teal-500 via-cyan-600 to-sky-700 lg:block">
      <div className="absolute -top-24 -left-24 size-96 rounded-full bg-white/15 blur-3xl" />
      <div className="absolute -right-20 bottom-0 size-[28rem] rounded-full bg-sky-300/25 blur-3xl" />
      <div className="relative flex h-full flex-col justify-between p-12 text-white">
        <AuthBrand />
        <div className="relative h-[22rem]">
          <FloatingCard className="top-0 left-0 w-72 animate-float">
            <p className="text-xs font-medium text-teal-700">Next appointment</p>
            <p className="mt-1 font-semibold">HydraFacial Glow</p>
            <p className="text-sm text-zinc-500">Thu, 15 Oct · 4:15 PM · Bandra West</p>
            <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700">
              <CalendarCheck className="size-4" /> Confirmed on WhatsApp
            </div>
          </FloatingCard>
          <FloatingCard className="top-28 right-4 w-56 animate-float-slow">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                <Gift className="size-5" />
              </span>
              <div>
                <p className="text-2xl leading-none font-semibold">1,240</p>
                <p className="text-xs text-zinc-500">loyalty points · Gold</p>
              </div>
            </div>
          </FloatingCard>
          <FloatingCard className="bottom-0 left-12 w-64 animate-float [animation-delay:1.5s]">
            <p className="text-xs font-medium text-teal-700">Laser package</p>
            <div className="mt-2 flex gap-1">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className={cn("h-2 flex-1 rounded-full", i < 5 ? "bg-teal-500" : "bg-zinc-200")} />
              ))}
            </div>
            <p className="mt-2 text-sm text-zinc-500">3 of 8 sessions left</p>
          </FloatingCard>
        </div>
        <div className="space-y-3">
          <h2 className="max-w-md text-3xl font-semibold tracking-tight text-balance">Your skin & hair journey, all in one place.</h2>
          <p className="max-w-md text-white/80">Book visits, see prescriptions and before/after photos, track packages and pay bills — no app download needed.</p>
          <div className="flex items-center gap-2 text-sm text-white/90">
            <span className="flex">
              {Array.from({ length: 5 }, (_, i) => (
                <Star key={i} className="size-4 fill-amber-300 text-amber-300" />
              ))}
            </span>
            4.8 from 2,900+ patients
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PatientLoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<"login" | "register">("login")
  const [usePassword, setUsePassword] = useState(false)
  const [name, setName] = useState("")
  const [method, setMethod] = useState<"phone" | "email">("phone")
  const [identifier, setIdentifier] = useState("98765 43210")
  const [step, setStep] = useState<"identify" | "otp">("identify")
  const [channel, setChannel] = useState<"WhatsApp" | "SMS">("WhatsApp")
  const [otp, setOtp] = useState("")
  const [verifying, setVerifying] = useState(false)
  const { left, reset } = useCountdown(30, step === "otp")

  const send = (via: "WhatsApp" | "SMS") => {
    setChannel(via)
    setStep("otp")
    setOtp("")
    reset()
    toast.success(`Code sent on ${via}`, { description: "Demo code: 482913 (any 6 digits work)" })
  }

  const verify = (code: string) => {
    if (code.length !== 6) return
    setVerifying(true)
    window.setTimeout(() => router.push("/patient"), 700)
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.1fr_1fr]">
      <Showcase />
      <div className="relative flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <AuthBrand className="lg:hidden" />
          <BackLink className="ml-auto" />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 py-10">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="size-3.5" /> Patient portal
            </span>
            <h1 className="text-3xl font-semibold tracking-tight">{step === "otp" ? "Check your " + channel : mode === "login" ? "Welcome back 👋" : "Create your account"}</h1>
            <p className="text-muted-foreground">
              {step === "identify"
                ? mode === "login"
                  ? "Sign in with the mobile number or email you registered with."
                  : "Register once to book online, see your records and earn loyalty points."
                : `We sent a 6-digit code to ${method === "phone" ? "+91 " + identifier : identifier}.`}
            </p>
          </div>

          {step === "identify" ? (
            <div key={`identify-${mode}`} className="animate-in space-y-5 duration-300 fade-in slide-in-from-bottom-2">
              <div className="grid grid-cols-2 border-b">
                {(["login", "register"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition ${mode === m ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                  >
                    {m === "login" ? "Login" : "Register"}
                  </button>
                ))}
              </div>
              {mode === "register" && (
                <div className="space-y-2">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" className="h-11 text-base" placeholder="As on your ID" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              )}
              <ToggleGroup type="single" variant="outline" value={method} onValueChange={(v) => v && setMethod(v as typeof method)} className="w-full">
                <ToggleGroupItem value="phone" className="flex-1">
                  <Smartphone /> Mobile
                </ToggleGroupItem>
                <ToggleGroupItem value="email" className="flex-1">
                  <Mail /> Email
                </ToggleGroupItem>
              </ToggleGroup>
              <div className="space-y-2">
                <Label htmlFor="identifier">{method === "phone" ? "Mobile number" : "Email address"}</Label>
                {method === "phone" ? (
                  <div className="flex">
                    <span className="flex items-center gap-1.5 rounded-l-lg border border-r-0 bg-muted px-3 text-sm whitespace-nowrap text-muted-foreground">🇮🇳 +91</span>
                    <Input id="identifier" inputMode="tel" className="h-11 rounded-l-none text-base" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
                  </div>
                ) : (
                  <Input id="identifier" type="email" className="h-11 text-base" placeholder="you@example.com" onChange={(e) => setIdentifier(e.target.value)} />
                )}
              </div>
              {mode === "login" && usePassword ? (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    verify("000000")
                  }}
                >
                  <div className="space-y-2">
                    <Label htmlFor="patient-password">Password</Label>
                    <Input id="patient-password" type="password" className="h-11" defaultValue="demo-password" />
                  </div>
                  <Button type="submit" size="lg" className="h-11 w-full" disabled={!identifier || verifying}>
                    {verifying ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {verifying ? "Signing in…" : "Login"}
                  </Button>
                </form>
              ) : (
                <div className="grid gap-2">
                  <Button
                    size="lg"
                    className="h-11 bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => send("WhatsApp")}
                    disabled={!identifier || (mode === "register" && !name)}
                  >
                    <MessageCircle /> Get code on WhatsApp
                  </Button>
                  <Button size="lg" variant="outline" className="h-11" onClick={() => send("SMS")} disabled={!identifier || (mode === "register" && !name)}>
                    <Smartphone /> Send code by SMS
                  </Button>
                </div>
              )}
              {mode === "login" && (
                <button className="w-full text-center text-sm font-medium text-primary hover:underline" onClick={() => setUsePassword(!usePassword)}>
                  {usePassword ? "Login with OTP instead" : "Login with password instead"}
                </button>
              )}
            </div>
          ) : (
            <div key="otp" className="animate-in space-y-6 duration-300 fade-in slide-in-from-bottom-2">
              <InputOTP
                maxLength={6}
                value={otp}
                onChange={setOtp}
                onComplete={verify}
                autoFocus
                containerClassName="justify-center"
                aria-label="One-time code"
              >
                <InputOTPGroup>
                  {[0, 1, 2].map((i) => (
                    <InputOTPSlot key={i} index={i} className="size-12 text-lg" />
                  ))}
                </InputOTPGroup>
                <InputOTPSeparator />
                <InputOTPGroup>
                  {[3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} className="size-12 text-lg" />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              <Button size="lg" className="h-11 w-full" disabled={otp.length !== 6 || verifying} onClick={() => verify(otp)}>
                {verifying ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {verifying ? "Verifying…" : "Verify & continue"}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button className="text-muted-foreground hover:text-foreground" onClick={() => setStep("identify")}>
                  Change number
                </button>
                {left > 0 ? (
                  <span className="text-muted-foreground tabular-nums">Resend in 0:{String(left).padStart(2, "0")}</span>
                ) : (
                  <button className="font-medium text-primary" onClick={() => send(channel === "WhatsApp" ? "SMS" : "WhatsApp")}>
                    Resend via {channel === "WhatsApp" ? "SMS" : "WhatsApp"}
                  </button>
                )}
              </div>
            </div>
          )}

          <p className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            You can only ever see your own records. Every sign-in is logged and protected under the DPDP Act, 2023.
          </p>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          {mode === "login" ? "New here? Choose Register above, or scan the QR code at the front desk." : "By registering you agree to our terms and privacy policy."}
        </p>
      </div>
    </main>
  )
}
