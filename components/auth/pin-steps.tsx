"use client"

import { useState } from "react"
import { Digits } from "@/components/auth/digits"
import { Button } from "@/components/ui/button"
import { DEMO_EMAIL_CODE } from "@/lib/otp"
import { hasPin, isEasyPin, isPin, MAX_WRONG_PINS, PIN_LENGTH, savePin } from "@/lib/pin"
import type { Staff } from "@/lib/types"

/** "ro•••@gmail.com" */
const hideEmail = (email: string) => email.replace(/^(.{0,2}).*(@.*)$/, "$1•••$2")

function Step({ title, hint, children, onSubmit }: { title: string; hint: React.ReactNode; children: React.ReactNode; onSubmit: () => void }) {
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
    </form>
  )
}

/** The code that was sent by email: for the super admin at every sign-in, for everyone when the PIN is forgotten. */
export function EmailCode({ person, onDone }: { person: Staff; onDone: () => void }) {
  const [code, setCode] = useState("")
  const [problem, setProblem] = useState("")
  const check = (value = code) => {
    if (value === DEMO_EMAIL_CODE) return onDone()
    setProblem(value.length < DEMO_EMAIL_CODE.length ? `Enter all ${DEMO_EMAIL_CODE.length} digits` : "This code is not correct")
    if (value.length === DEMO_EMAIL_CODE.length) setCode("")
  }
  return (
    <Step title="Check your email" hint={`We sent a code to ${hideEmail(person.email)}`} onSubmit={() => check()}>
      <Digits
        id="email-code"
        label="Code"
        length={DEMO_EMAIL_CODE.length}
        value={code}
        autoFocus
        problem={problem}
        onChange={(next) => {
          setCode(next)
          if (next) setProblem("")
        }}
        onComplete={check}
      />
      <p className="text-[13px] text-muted-foreground">
        Nothing is sent in this demo. Use <b className="font-mono font-semibold text-foreground">{DEMO_EMAIL_CODE}</b>
      </p>
      <Button type="submit" size="lg" className="h-11 w-full">
        Continue
      </Button>
    </Step>
  )
}

function ChoosePin({ person, isNew, onDone }: { person: Staff; isNew: boolean; onDone: () => void }) {
  const [pin, setPin] = useState("")
  const [again, setAgain] = useState("")
  const [problem, setProblem] = useState<{ at: "pin" | "again"; text: string } | null>(null)
  const fail = (at: "pin" | "again", text: string) => {
    ;(at === "pin" ? setPin : setAgain)("")
    setProblem({ at, text })
    document.getElementById(at === "pin" ? "new-pin" : "pin-again")?.focus()
  }
  const pinIsFine = (value: string) => {
    if (value.length < PIN_LENGTH) fail("pin", `Enter ${PIN_LENGTH} digits`)
    else if (isEasyPin(value)) fail("pin", "This PIN is too easy to guess. Choose another one")
    else return true
    return false
  }
  const save = (second = again) => {
    if (!pinIsFine(pin)) return
    if (second !== pin) return fail("again", second ? "The two PINs are not the same" : "Type the PIN once more")
    savePin(person.id, pin)
    onDone()
  }
  return (
    <Step title={isNew ? "Choose your PIN" : "Choose a new PIN"} hint="You type it after your password, and to open a locked screen. Do not tell it to anyone." onSubmit={() => save()}>
      <Digits
        id="new-pin"
        label="New PIN"
        length={PIN_LENGTH}
        value={pin}
        hidden
        autoFocus
        problem={problem?.at === "pin" ? problem.text : undefined}
        onChange={(next) => {
          setPin(next)
          if (next) setProblem(null)
        }}
        onComplete={(value) => pinIsFine(value) && document.getElementById("pin-again")?.focus()}
      />
      <Digits
        id="pin-again"
        label="The same PIN again"
        length={PIN_LENGTH}
        value={again}
        hidden
        problem={problem?.at === "again" ? problem.text : undefined}
        onChange={(next) => {
          setAgain(next)
          if (next) setProblem(null)
        }}
        onComplete={save}
      />
      <Button type="submit" size="lg" className="h-11 w-full">
        Save PIN
      </Button>
    </Step>
  )
}

/** Asks for the PIN. Whoever has none, or forgot it, chooses one. */
export function PinSteps({ person, title, hint, onDone, onTooMany }: { person: Staff; title: string; hint: string; onDone: () => void; onTooMany: () => void }) {
  const [isNew] = useState(() => !hasPin(person.id))
  const [step, setStep] = useState<"pin" | "code" | "choose">(isNew ? "choose" : "pin")
  const [pin, setPin] = useState("")
  const [wrong, setWrong] = useState(0)
  const [problem, setProblem] = useState("")

  if (step === "code") return <EmailCode person={person} onDone={() => setStep("choose")} />
  if (step === "choose") return <ChoosePin person={person} isNew={isNew} onDone={onDone} />

  const check = (value = pin) => {
    if (value.length < PIN_LENGTH) return setProblem(`Enter your ${PIN_LENGTH}-digit PIN`)
    if (isPin(person.id, value)) return onDone()
    const left = MAX_WRONG_PINS - wrong - 1
    if (!left) return onTooMany()
    setWrong(wrong + 1)
    setPin("")
    setProblem(`This PIN is wrong. Tries left: ${left}`)
  }
  return (
    <Step title={title} hint={hint} onSubmit={() => check()}>
      <Digits
        id="pin"
        label={`${PIN_LENGTH}-digit PIN`}
        length={PIN_LENGTH}
        value={pin}
        hidden
        autoFocus
        problem={problem}
        onChange={(next) => {
          setPin(next)
          if (next) setProblem("")
        }}
        onComplete={check}
      />
      <Button type="submit" size="lg" className="h-11 w-full">
        Continue
      </Button>
      <Button type="button" variant="link" className="h-auto p-0" onClick={() => setStep("code")}>
        Forgot your PIN?
      </Button>
    </Step>
  )
}
