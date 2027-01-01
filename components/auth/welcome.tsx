"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { AuthFrame } from "@/components/auth/auth-frame"
import { Step, TextField, useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import { api, ApiError } from "@/lib/api/client"
import type { InvitedPerson } from "@/lib/api/clinic"
import { MIN_PASSWORD } from "@/lib/login-rules"
import { EMAIL_KEY } from "@/lib/session"

const onLink = (notify: () => void) => {
  window.addEventListener("hashchange", notify)
  return () => window.removeEventListener("hashchange", notify)
}

/** The access link that our company sends to the super admin of a new clinic. The part after "#" never reaches a server by itself. */
export function Welcome() {
  const token = useSyncExternalStore<string | null>(onLink, () => location.hash.slice(1), () => null)
  return <AuthFrame>{token === null ? <Waiting /> : <FirstPassword key={token} token={token} />}</AuthFrame>
}

const Waiting = () => (
  <p role="status" className="flex items-center gap-2 text-muted-foreground">
    <Loader2 className="size-4 animate-spin" aria-hidden /> Opening your link
  </p>
)

function FirstPassword({ token }: { token: string }) {
  const router = useRouter()
  const [person, setPerson] = useState<InvitedPerson>()
  const [broken, setBroken] = useState(token ? "" : "This link is not complete. Open it again from the message you got")
  const [password, setPassword] = useState("")
  const [again, setAgain] = useState("")
  const [wrong, setWrong] = useState<{ at: "password" | "again"; text: string } | null>(null)
  const { busy, problem, setProblem, send } = useSend()
  useEffect(() => {
    if (!token) return
    let here = true
    api.login.invited({ inviteRequest: { token } }).then(
      (found) => here && setPerson(found),
      (error) => here && setBroken(error instanceof ApiError ? error.message : "Something went wrong. Please try again")
    )
    return () => {
      here = false
    }
  }, [token])

  if (broken) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold tracking-tight">This link cannot be used</h1>
          <p role="alert" className="text-muted-foreground">
            {broken}
          </p>
        </div>
        <Button asChild size="lg" className="h-11 w-full">
          <Link href="/">Go to sign in</Link>
        </Button>
      </div>
    )
  }
  if (!person) return <Waiting />

  const clear = () => {
    setWrong(null)
    setProblem("")
  }
  const save = () => {
    if (password.trim().length < MIN_PASSWORD) return setWrong({ at: "password", text: `Use at least ${MIN_PASSWORD} characters` })
    if (again !== password) return setWrong({ at: "again", text: again ? "The two passwords are not the same" : "Type the password once more" })
    void send(async () => {
      await api.login.chooseFirstPassword({ firstPasswordRequest: { token, newPassword: password } })
      localStorage.setItem(EMAIL_KEY, person.email)
      // Next.js keeps this page after leaving it.
      setPassword("")
      setAgain("")
      toast.success("Your password is saved. Sign in with it")
      router.replace("/")
    })
  }
  return (
    <Step title={`Welcome, ${person.name}`} hint={`You are the super admin of ${person.clinicName}. Choose a password that only you know.`} busy={busy} submit="Save password" onSubmit={save}>
      {/* Also tells a password manager whose password this is. */}
      <TextField id="welcome-email" label="Your email" type="email" autoComplete="username" readOnly value={person.email} />
      <TextField
        id="new-password"
        label={`Password, at least ${MIN_PASSWORD} characters`}
        type="password"
        autoComplete="new-password"
        autoFocus
        maxLength={128}
        value={password}
        problem={wrong?.at === "password" ? wrong.text : undefined}
        onChange={(e) => {
          setPassword(e.target.value)
          clear()
        }}
      />
      <TextField
        id="password-again"
        label="The same password again"
        type="password"
        autoComplete="new-password"
        maxLength={128}
        value={again}
        problem={wrong?.at === "again" ? wrong.text : problem}
        onChange={(e) => {
          setAgain(e.target.value)
          clear()
        }}
      />
    </Step>
  )
}
