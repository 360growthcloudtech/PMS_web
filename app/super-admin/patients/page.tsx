import type { Metadata } from "next"
import { PatientsModule } from "@/components/modules/admin/patients"

export const metadata: Metadata = { title: "Patients" }

export default function Page() {
  return <PatientsModule base="/super-admin" />
}
