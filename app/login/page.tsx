"use client"

import Link from "next/link"
import { ArrowRight, ArrowLeft, MessageCircle, ShieldCheck, Stethoscope, UserRound } from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { ORGANISATION } from "@/lib/data"

const OPTIONS = [
  {
    href: "/login/patient",
    icon: UserRound,
    title: "I'm a patient",
    text: "Sign in with your mobile number — we'll send a code on WhatsApp.",
    meta: "OTP · no password",
    card: "bg-gradient-to-br from-teal-500 via-cyan-600 to-sky-700 text-white",
    chip: "bg-white/20",
    preview: (
      <div className="flex items-center gap-2 rounded-xl bg-white/90 p-2.5 text-xs text-zinc-800 shadow-lg">
        <MessageCircle className="size-4 text-emerald-600" />
        <span>
          <b>482913</b> is your login code
        </span>
      </div>
    ),
  },
  {
    href: "/login/doctor",
    icon: Stethoscope,
    title: "Doctor & clinical staff",
    text: "Doctors, therapists, counsellors and pharmacists.",
    meta: "Password or tablet PIN",
    card: "bg-[radial-gradient(ellipse_at_top_left,#065f46,#022c22_60%)] text-emerald-50",
    chip: "bg-white/10",
    preview: (
      <svg viewBox="0 0 200 40" className="h-10 w-full text-emerald-300" aria-hidden>
        <path d="M0 20 H60 L66 20 L70 8 L76 34 L82 4 L88 26 L92 20 H200" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="1000" className="animate-ecg" />
      </svg>
    ),
  },
  {
    href: "/login/super-admin",
    icon: ShieldCheck,
    title: "Super Admin",
    text: "Clinic operations, billing, staff, reports and roles across branches.",
    meta: "Email & password",
    card: "bg-zinc-950 text-white ring-1 ring-white/10",
    chip: "bg-amber-400/15 text-amber-300",
    preview: (
      <div className="space-y-1.5">
        <div className="h-7 rounded-md border border-white/15 bg-white/5" />
        <div className="h-7 rounded-md border border-white/15 bg-white/5" />
        <div className="h-7 rounded-md bg-amber-400" />
      </div>
    ),
  },
]

export default function LoginChooser() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_16%,transparent),transparent_60%)]" />
      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" aria-label={`${ORGANISATION.name} home`}>
          <BrandLogo className="h-16" priority />
        </Link>
        <Link href="/" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Home
        </Link>
      </header>
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-10 px-6 pb-16">
        <div className="space-y-3 text-center">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Who&apos;s signing in?</h1>
          <p className="text-muted-foreground">Each portal has its own secure sign-in.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {OPTIONS.map((o) => {
            const isComingSoon = o.href.includes("patient") || o.href.includes("doctor")
            return (
              <Link
                key={o.href}
                href={isComingSoon ? "#" : o.href}
                onClick={(e) => {
                  if (isComingSoon) {
                    e.preventDefault()
                    toast.info(`${o.title} — Coming soon!`, {
                      description: "This portal is currently under development. Only Super Admin is accessible for now.",
                    })
                  }
                }}
                className={`group relative flex min-h-80 flex-col justify-between overflow-hidden rounded-3xl p-6 shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-2xl ${o.card}`}
              >
                <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-white/10 blur-2xl transition group-hover:scale-125" />
                <div className="relative flex items-center justify-between">
                  <span className={`flex size-11 items-center justify-center rounded-2xl ${o.chip}`}>
                    <o.icon className="size-5" />
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${o.chip}`}>
                    {isComingSoon ? "Coming soon" : o.meta}
                  </span>
                </div>
                <div className="relative">{o.preview}</div>
                <div className="relative space-y-1.5">
                  <h2 className="text-xl font-semibold">{o.title}</h2>
                  <p className="text-sm opacity-75">{o.text}</p>
                  <span className="inline-flex items-center gap-1.5 pt-2 text-sm font-medium">
                    {isComingSoon ? "Coming soon" : "Continue"} <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </main>
  )
}
