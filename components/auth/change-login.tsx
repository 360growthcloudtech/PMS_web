"use client"

import { useState } from "react"
import { KeyRound, Loader2, LockKeyhole } from "lucide-react"
import { toast } from "sonner"
import { Digits } from "@/components/auth/digits"
import { pinProblem } from "@/components/auth/pin-steps"
import { TextField, useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { api } from "@/lib/api/client"
import { MIN_PASSWORD, PIN_LENGTH } from "@/lib/login-rules"

function ChangeDialog({ open, onOpenChange, icon: Icon, title, hint, problem, busy, onSave, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  icon: typeof KeyRound
  title: string
  hint: string
  problem: string
  busy: boolean
  onSave: () => void
  children: React.ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Icon /> {title}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            onSave()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{hint}</DialogDescription>
          </DialogHeader>
          {children}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const NO_PASSWORDS = { old: "", next: "" }
export function ChangePassword() {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(NO_PASSWORDS)
  const { busy, problem, setProblem, send } = useSend()
  const set = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch })
    setProblem("")
  }
  const show = (on: boolean) => {
    setOpen(on)
    setForm(NO_PASSWORDS)
    setProblem("")
  }
  const save = () => {
    if (!form.old) return setProblem("Enter your password")
    if (form.next.trim().length < MIN_PASSWORD) return setProblem(`Use at least ${MIN_PASSWORD} characters for the new password`)
    void send(async () => {
      await api.login.changePassword({ changePasswordRequest: { password: form.old, newPassword: form.next } })
      toast.success("Your password is changed")
      show(false)
    })
  }
  return (
    <ChangeDialog open={open} onOpenChange={show} icon={KeyRound} title="Change password" hint="You stay signed in here. Every other computer is signed out." problem={problem} busy={busy} onSave={save}>
      <TextField id="old-password" label="Your password" type="password" autoComplete="current-password" maxLength={128} value={form.old} onChange={(e) => set({ old: e.target.value })} />
      <TextField id="next-password" label={`New password, at least ${MIN_PASSWORD} characters`} type="password" autoComplete="new-password" maxLength={128} value={form.next} onChange={(e) => set({ next: e.target.value })} />
    </ChangeDialog>
  )
}

const NO_PINS = { password: "", old: "", next: "" }
export function ChangePin() {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(NO_PINS)
  const { busy, problem, setProblem, send } = useSend()
  const set = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch })
    setProblem("")
  }
  const show = (on: boolean) => {
    setOpen(on)
    setForm(NO_PINS)
    setProblem("")
  }
  const save = () => {
    if (!form.password) return setProblem("Enter your password")
    if (form.old.length < PIN_LENGTH) return setProblem("Enter your old PIN")
    const wrong = pinProblem(form.next)
    if (wrong) return setProblem(wrong)
    void send(async () => {
      await api.login.changePin({ changePinRequest: { password: form.password, oldPin: form.old, pin: form.next } })
      toast.success("Your PIN is changed")
      show(false)
    })
  }
  return (
    <ChangeDialog open={open} onOpenChange={show} icon={LockKeyhole} title="Change PIN" hint="You type it after your password, and to open a locked screen." problem={problem} busy={busy} onSave={save}>
      <TextField id="pin-password" label="Your password" type="password" autoComplete="current-password" maxLength={128} value={form.password} onChange={(e) => set({ password: e.target.value })} />
      <Digits id="old-pin" label="Old PIN" length={PIN_LENGTH} value={form.old} hidden onChange={(old) => set({ old })} />
      <Digits id="next-pin" label="New PIN" length={PIN_LENGTH} value={form.next} hidden onChange={(next) => set({ next })} />
    </ChangeDialog>
  )
}
