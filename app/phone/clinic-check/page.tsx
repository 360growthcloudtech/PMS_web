import type { Metadata } from "next"
import { PhoneCheck } from "@/components/phone-check"

export const metadata: Metadata = { title: "Clinic photos", robots: { index: false }, referrer: "no-referrer" }

/** Opened by scanning the code of the clinic check. It works without a login, only as long as the code does. */
export default function Page() {
  return <PhoneCheck />
}
