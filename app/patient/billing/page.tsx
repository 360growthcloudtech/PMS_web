import type { Metadata } from "next"
import { PatientBilling } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Bills & packages" }

export default function Page() {
  return <PatientBilling />
}
