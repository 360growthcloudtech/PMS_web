import type { Metadata } from "next"
import { DoctorPatients } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "My patients" }

export default function Page() {
  return <DoctorPatients base="/doctor" />
}
