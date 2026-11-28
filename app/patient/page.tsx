import type { Metadata } from "next"
import { PatientOverview } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Overview" }

export default function Page() {
  return <PatientOverview />
}
