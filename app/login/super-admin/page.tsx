"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck } from "lucide-react"
import { AuthBrand, BackLink } from "@/components/auth/auth-shared"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function SuperAdminLoginPage() {
  const router = useRouter()
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  return (
    // Always dark: the `dark` class switches every shadcn token inside this tree.
    <main className="dark relative flex min-h-screen flex-col overflow-hidden bg-zinc-950 text-white">
      <div className="pointer-events-none absolute inset-0 animate-grid-pan bg-[linear-gradient(rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.05)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute top-1/4 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-amber-500/15 blur-[120px]" />

      <header className="relative flex items-center justify-between px-6 py-6 sm:px-10">
        <AuthBrand subtitle="Super Admin console" />
        <BackLink />
      </header>

      <div className="relative flex flex-1 items-center justify-center px-6 py-8">
        <form
          className="w-full max-w-md space-y-6 rounded-3xl border border-white/10 bg-zinc-900/70 p-8 shadow-2xl shadow-black/50 backdrop-blur-xl"
          onSubmit={(e) => {
            e.preventDefault()
            setLoading(true)
            window.setTimeout(() => router.push("/super-admin"), 500)
          }}
        >
          <div className="space-y-4">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300">
              <ShieldCheck className="size-6" />
            </span>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight">Super Admin sign in</h1>
              <p className="text-sm text-white/60">Manage every branch, user and record.</p>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sa-email" className="text-white/80">
              Email
            </Label>
            <Input id="sa-email" type="email" className="h-11 border-white/10 bg-white/5" defaultValue="vikram.malhotra@skinfinityderma.in" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="sa-password" className="text-white/80">
                Password
              </Label>
              <button type="button" className="text-xs text-amber-300 hover:underline">
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Input id="sa-password" type={show ? "text" : "password"} className="h-11 border-white/10 bg-white/5 pr-10" defaultValue="demo-password" />
              <button
                type="button"
                onClick={() => setShow(!show)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-white/50 hover:text-white"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <Label className="flex items-center gap-2 font-normal text-white/60">
            <Checkbox defaultChecked /> Keep me signed in
          </Label>
          <Button type="submit" size="lg" className="h-11 w-full bg-amber-400 font-semibold text-zinc-950 hover:bg-amber-300" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <LogIn />} {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>

      <p className="relative pb-6 text-center text-xs text-white/40">All access is monitored and recorded.</p>
    </main>
  )
}
