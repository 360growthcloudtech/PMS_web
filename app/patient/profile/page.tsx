import type { Metadata } from "next"
import { PatientProfile } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "My profile" }

export default function Page() {
  return <PatientProfile />
}
