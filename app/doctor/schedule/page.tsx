import type { Metadata } from "next"
import { DoctorSchedule } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "My schedule" }

export default function Page() {
  return <DoctorSchedule base="/doctor" />
}
