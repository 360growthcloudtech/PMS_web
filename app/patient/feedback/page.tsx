import type { Metadata } from "next"
import { PatientFeedback } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Feedback" }

export default function Page() {
  return <PatientFeedback />
}
