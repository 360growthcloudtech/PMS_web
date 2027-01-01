"use client"

import { useState } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ApiError } from "@/lib/api/client"

/** One request at a time, and the message when it fails. */
export function useSend() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  /** `onFail` may handle a mistake itself: then it returns true and no message is shown. */
  async function send(work: () => Promise<void>, onFail?: (error: ApiError) => boolean | void) {
    if (busy) return
    setBusy(true)
    setProblem("")
    try {
      await work()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (!onFail?.(error)) setProblem(error.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, problem, setProblem, send }
}

/** One step of the sign-in. */
export function Step({ title, hint, busy, submit, onSubmit, children, more }: {
  title: string
  hint: React.ReactNode
  busy: boolean
  submit: React.ReactNode
  onSubmit: () => void
  children: React.ReactNode
  more?: React.ReactNode
}) {
  return (
    <form
      noValidate
      className="w-full space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <div className="space-y-1.5">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{hint}</p>
      </div>
      {children}
      <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        {submit}
      </Button>
      {more}
    </form>
  )
}

/** A field with its message below it. A password can be shown. */
export function TextField({ id, label, problem, type, ...input }: { id: string; label: string; problem?: string } & React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false)
  const secret = type === "password"
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} type={secret && show ? "text" : type} className={secret ? "h-11 pr-11" : "h-11"} aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined} {...input} />
        {secret && (
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-[13px] text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
