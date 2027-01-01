"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { ArrowLeft } from "lucide-react"
import { AuthFrame } from "@/components/auth/auth-frame"
import { EmailCode } from "@/components/auth/email-code"
import { ForgotPassword } from "@/components/auth/forgot-password"
import { PinSteps } from "@/components/auth/pin-steps"
import { Step, TextField, useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api/client"
import type { CodeSent, SignedIn } from "@/lib/api/clinic"
import { isEmail } from "@/lib/login-rules"
import { currentLogin, EMAIL_KEY, openPortal, signInNotice, signOut, subscribeToSession } from "@/lib/session"
import { HOME } from "@/lib/user-access"

const savedEmail = () => localStorage.getItem(EMAIL_KEY) ?? ""
const never = () => () => {}

type Now = { step: "password" } | { step: "code"; sent: CodeSent } | { step: "pin"; hasPin: boolean } | { step: "forgot" }

/** One sign-in for everyone at the clinic: the email decides whose screens open. */
export function SignIn() {
  const router = useRouter()
  const login = useSyncExternalStore(subscribeToSession, currentLogin, () => null)
  const notice = useSyncExternalStore(subscribeToSession, signInNotice, () => "")
  const saved = useSyncExternalStore(never, savedEmail, () => "")
  const [typed, setTyped] = useState<string>()
  const email = typed ?? saved
  const [password, setPassword] = useState("")
  const [remember, setRemember] = useState(true)
  const [wrong, setWrong] = useState<{ at: "email" | "password"; text: string } | null>(null)
  const { busy, problem, setProblem, send } = useSend()
  const [now, setNow] = useState<Now>({ step: "password" })

  // After the last step, and for someone who is still signed in.
  useEffect(() => {
    if (login) router.replace(HOME)
  }, [login, router])

  // Next.js keeps this page after leaving it. The next person must not find the password or the step of the last one.
  useEffect(
    () => () => {
      setNow({ step: "password" })
      setPassword("")
    },
    []
  )

  const back = () => {
    setNow({ step: "password" })
    setPassword("")
    setWrong(null)
  }
  /** A browser can keep a password, so one more step follows: the PIN, or a code by email if the backend sent one. */
  const next = async (opened: SignedIn) => (opened.isLocked ? setNow({ step: "pin", hasPin: opened.hasPin }) : openPortal())
  const askPassword = async () => {
    const { signedIn, codeSent } = await api.login.signIn({ signInRequest: { email: email.trim(), password } })
    if (codeSent) setNow({ step: "code", sent: codeSent })
    else if (signedIn) await next(signedIn)
  }
  const submit = () => {
    if (!isEmail(email)) return setWrong({ at: "email", text: "Enter your email" })
    if (!password) return setWrong({ at: "password", text: "Enter your password" })
    void send(async () => {
      await askPassword()
      if (remember) localStorage.setItem(EMAIL_KEY, email.trim())
      else localStorage.removeItem(EMAIL_KEY)
    })
  }
  const clear = () => {
    setWrong(null)
    setProblem("")
  }

  return (
    <AuthFrame>
      {now.step === "password" && (
        <Step
          title="Welcome back"
          hint="Sign in with your email and password"
          busy={busy}
          submit="Continue"
          onSubmit={submit}
          more={
            <Button type="button" variant="link" className="h-auto p-0" onClick={() => setNow({ step: "forgot" })}>
              Forgot your password, or no password yet?
            </Button>
          }
        >
          {notice && !problem && (
            <p role="status" className="rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-900">
              {notice}
            </p>
          )}
          <TextField
            id="email"
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="name@clinic.com"
            value={email}
            problem={wrong?.at === "email" ? wrong.text : undefined}
            onChange={(e) => {
              setTyped(e.target.value)
              clear()
            }}
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            value={password}
            problem={wrong?.at === "password" ? wrong.text : problem}
            onChange={(e) => {
              setPassword(e.target.value)
              clear()
            }}
          />
          <Label className="flex w-fit items-center gap-2 font-normal text-muted-foreground">
            <Checkbox checked={remember} onCheckedChange={(on) => setRemember(on === true)} /> Remember my email
          </Label>
        </Step>
      )}
      {now.step === "code" && (
        <EmailCode
          key={now.sent.codeId}
          sent={now.sent}
          onSendAgain={askPassword}
          onCode={async (code) => next(await api.login.useCode({ codeRequest: { codeId: now.sent.codeId, code } }))}
        />
      )}
      {now.step === "pin" && <PinSteps hasPin={now.hasPin} title="Type your PIN" hint="The last step of your sign-in" onOpen={openPortal} onEnded={back} />}
      {now.step === "forgot" && (
        <ForgotPassword
          email={email}
          onDone={(done) => {
            setTyped(done)
            back()
          }}
        />
      )}
      {now.step !== "password" && (
        <Button
          type="button"
          variant="ghost"
          className="-ml-3 text-muted-foreground"
          onClick={() => {
            // The password already opened a login that waits for the PIN.
            if (now.step === "pin") signOut()
            back()
          }}
        >
          <ArrowLeft /> Back to email and password
        </Button>
      )}
    </AuthFrame>
  )
}
