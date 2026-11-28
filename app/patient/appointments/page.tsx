import type { Metadata } from "next"
import { PatientAppointments } from "@/components/modules/patient/patient-pages"

export const metadata: Metadata = { title: "Appointments" }

export default function Page() {
  return <PatientAppointments />
}
