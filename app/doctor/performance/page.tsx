import type { Metadata } from "next"
import { DoctorPerformance } from "@/components/modules/doctor/doctor-pages"

export const metadata: Metadata = { title: "Performance" }

export default function Page() {
  return <DoctorPerformance />
}
