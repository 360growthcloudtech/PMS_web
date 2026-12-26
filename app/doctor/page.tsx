import type { Metadata } from "next"
import { DoctorDashboard } from "@/components/modules/doctor/doctor-dashboard"

export const metadata: Metadata = { title: "Today" }

export default function Page() {
  return <DoctorDashboard base="/doctor" />
}
