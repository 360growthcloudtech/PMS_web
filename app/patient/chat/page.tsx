import type { Metadata } from "next"
import { PatientChat } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Chat with clinic" }

export default function Page() {
  return <PatientChat />
}
