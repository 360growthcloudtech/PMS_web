import type { Metadata } from "next"
import { Welcome } from "@/components/auth/welcome"

export const metadata: Metadata = { title: { absolute: "Welcome · Skinfinity Derma PMS" }, robots: { index: false }, referrer: "no-referrer" }

export default function Page() {
  return <Welcome />
}
