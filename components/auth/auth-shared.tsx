"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { ORGANISATION } from "@/lib/data"
import { cn } from "@/lib/utils"

export function AuthBrand({ className, subtitle }: { className?: string; subtitle?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-3", className)} aria-label={`${ORGANISATION.name} home`}>
      <BrandLogo onDark className="h-14" priority />
      {subtitle && <span className="text-sm font-medium opacity-80">{subtitle}</span>}
    </Link>
  )
}

export function BackLink({ href = "/login", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-1.5 text-sm opacity-70 transition hover:opacity-100", className)}>
      <ArrowLeft className="size-4" /> All sign-in options
    </Link>
  )
}

/** Seconds-remaining countdown that ticks while `running`; call `reset` to start over. */
export function useCountdown(seconds: number, running: boolean) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000)
    return () => window.clearInterval(id)
  }, [running])
  return { left, reset: () => setLeft(seconds) }
}
