import type { Metadata } from "next"
import { PatientRecords } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Medical records" }

export default function Page() {
  return <PatientRecords />
}
