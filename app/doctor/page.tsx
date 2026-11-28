import type { Metadata } from "next"
import { DoctorToday } from "@/components/modules/doctor/doctor-today"

export const metadata: Metadata = { title: "Today" }

export default function Page() {
  return <DoctorToday />
}
