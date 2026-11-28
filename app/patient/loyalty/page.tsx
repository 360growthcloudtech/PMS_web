import type { Metadata } from "next"
import { PatientLoyalty } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Loyalty rewards" }

export default function Page() {
  return <PatientLoyalty />
}
