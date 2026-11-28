"use client"

import Link from "next/link"
import {
  ArrowRight,
  Building,
  HeartPulse,
  KeyRound,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { branches, CURRENT_USERS, patients, staff } from "@/lib/data"
import { formatNumber } from "@/lib/format"
import { PORTALS } from "@/lib/navigation"
import type { PortalKey } from "@/lib/types"

const PORTAL_ICONS: Record<PortalKey, typeof UserRound> = {
  patient: UserRound,
  doctor: Stethoscope,
  "super-admin": ShieldCheck,
}

const HIGHLIGHTS = [
  { icon: HeartPulse, title: "One patient profile", text: "Registration, notes, photos, consents, packages and bills in one timeline." },
  { icon: MessageCircle, title: "WhatsApp automation", text: "Confirmations, diet charts, invoices, payment reminders and review requests." },
  { icon: Building, title: "Multi-branch, centralised", text: "One database for every branch, with group-level reporting and audit." },
]

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_60%)]" />
      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-12 md:py-16">
        <header className="flex items-center justify-between">
          <BrandLogo className="h-20" priority />
          <Button asChild variant="outline" size="sm">
            <Link href="/login">
              <KeyRound />
              Sign in
            </Link>
          </Button>
        </header>

        <section className="max-w-3xl space-y-4">
          <Badge variant="secondary">Proof of concept · dummy data</Badge>
          <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            One Patient Management System for every clinic, every role.
          </h1>
          <p className="text-lg text-muted-foreground text-pretty">
            Appointments, live patient status, billing with package deduction, loyalty, inventory, WhatsApp
            automation and reports — with a dedicated portal for patients, doctors and the super admin.
          </p>
          <div className="flex flex-wrap gap-6 pt-2 text-sm">
            <div>
              <p className="text-2xl font-semibold tabular-nums">{branches.length}</p>
              <p className="text-muted-foreground">Branches</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">{formatNumber(patients.length)}</p>
              <p className="text-muted-foreground">Patients (sample)</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">{staff.length}</p>
              <p className="text-muted-foreground">Staff accounts</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">26</p>
              <p className="text-muted-foreground">Requirements covered</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-medium text-muted-foreground">Choose a portal to explore</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.values(PORTALS).map((portal) => {
              const Icon = PORTAL_ICONS[portal.key]
              const user = CURRENT_USERS[portal.key]
              // const isComingSoon = portal.key === "patient" || portal.key === "doctor"
              const isComingSoon = false

              return (
                <Link
                  key={portal.key}
                  href={isComingSoon ? "#" : `/login/${portal.key}`}
                  onClick={(e) => {
                    if (isComingSoon) {
                      e.preventDefault()
                      toast.info(`${portal.name} — Coming soon!`, {
                        description: "This portal is currently under development. Only Super Admin is accessible for now.",
                      })
                    }
                  }}
                  className={`group relative flex flex-col gap-4 overflow-hidden rounded-2xl border bg-gradient-to-br ${portal.accent} bg-card p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-background shadow-xs">
                      <Icon className="size-5 text-primary" />
                    </div>
                    {isComingSoon && (
                      <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground bg-background/70">
                        Coming soon
                      </Badge>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-semibold">{portal.name}</h3>
                    <p className="text-sm text-muted-foreground">{portal.description}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs">
                    <span className="text-muted-foreground">
                      as <span className="font-medium text-foreground">{user.name}</span>
                    </span>
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {HIGHLIGHTS.map((h) => (
            <div key={h.title} className="flex gap-3 rounded-xl border bg-card/60 p-4">
              <h.icon className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="space-y-1">
                <p className="font-medium">{h.title}</p>
                <p className="text-sm text-muted-foreground">{h.text}</p>
              </div>
            </div>
          ))}
        </section>

        <footer className="text-xs text-muted-foreground">
          UI-only POC. All names, numbers and records are generated dummy data. Built with Next.js, shadcn/ui and
          AG Grid Community.
        </footer>
      </div>
    </main>
  )
}
