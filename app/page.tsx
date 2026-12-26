import type { Metadata } from "next"
import { SignIn } from "@/components/auth/sign-in"

export const metadata: Metadata = { title: { absolute: "Sign in · Skinfinity Derma PMS" } }

export default function Page() {
  return <SignIn />
}
