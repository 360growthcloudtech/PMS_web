"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { Lock } from "lucide-react"
import { PinSteps } from "@/components/auth/pin-steps"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { isLocked, lockIfUnused, noteUse, signedInId, signOut, subscribeToSession, unlock } from "@/lib/session"

const WORK = ["pointerdown", "keydown", "wheel", "touchstart"] as const
const NOTE_EVERY = 5_000

/** Locks the portal after a time without work. The page below stays as it is, so a half-filled form is not lost. */
export function LockScreen() {
  const router = useRouter()
  const locked = useSyncExternalStore(subscribeToSession, isLocked, () => false)
  const { staff } = useClinicSetup()
  const box = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    lockIfUnused()
    let noted = 0
    const onWork = () => {
      // A computer that slept wakes up with a key: it must lock, not count as work.
      lockIfUnused()
      if (isLocked() || Date.now() - noted < NOTE_EVERY) return
      noted = Date.now()
      noteUse()
    }
    if (!isLocked()) noteUse()
    WORK.forEach((e) => window.addEventListener(e, onWork, { capture: true, passive: true }))
    document.addEventListener("visibilitychange", lockIfUnused)
    const timer = setInterval(lockIfUnused, NOTE_EVERY)
    return () => {
      WORK.forEach((e) => window.removeEventListener(e, onWork, { capture: true }))
      document.removeEventListener("visibilitychange", lockIfUnused)
      clearInterval(timer)
    }
  }, [])

  // A native modal lies above every other dialog and closes them off. Its clicks and keys must not reach them, or they would close.
  // An open dialog also switches off the pointer for the whole page, hence pointer-events-auto.
  useEffect(() => {
    const dialog = box.current
    if (!locked || !dialog) return
    const open = () => dialog.isConnected && !dialog.open && dialog.showModal()
    const keep = (e: Event) => e.stopPropagation()
    const stay = (e: Event) => e.preventDefault()
    // The dialogs below listen for Esc before it even arrives here.
    const noEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
    }
    open()
    window.addEventListener("keydown", noEscape, true)
    dialog.addEventListener("close", open)
    dialog.addEventListener("cancel", stay)
    for (const type of ["pointerdown", "mousedown", "keydown"]) dialog.addEventListener(type, keep)
    return () => {
      window.removeEventListener("keydown", noEscape, true)
      dialog.removeEventListener("close", open)
      dialog.removeEventListener("cancel", stay)
      for (const type of ["pointerdown", "mousedown", "keydown"]) dialog.removeEventListener(type, keep)
    }
  }, [locked])

  if (!locked) return null
  const person = staff.find((s) => s.id === signedInId())!
  const leave = () => {
    signOut()
    router.push("/")
  }
  return (
    <dialog ref={box} aria-label="Screen locked" className="pointer-events-auto m-0 size-full max-h-none max-w-none bg-linear-to-br from-[#1d3f73] via-[#1f6f93] to-[#6fae5c] p-4 text-foreground print:hidden">
      <div className="grid min-h-full place-items-center">
        <div className="w-full max-w-md space-y-6 rounded-3xl bg-card p-8 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="grid size-14 place-items-center rounded-2xl border bg-white shadow-xs">
              <BrandLogo variant="mark" className="size-12" />
            </span>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="size-4" /> Locked
            </span>
          </div>
          <PinSteps person={person} title={person.name} hint="Type your PIN to go on where you stopped" onDone={unlock} onTooMany={leave} />
          <div className="border-t pt-4">
            <Button type="button" variant="outline" size="lg" className="h-11 w-full" onClick={leave}>
              Sign in as someone else
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
