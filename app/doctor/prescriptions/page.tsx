import type { Metadata } from "next"
import { DoctorPrescriptions } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "Prescriptions" }

export default function Page() {
  return <DoctorPrescriptions base="/doctor" />
}
