import type { Metadata } from "next"
import { DoctorPerformance } from "@/components/modules/doctor/doctor-pages"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Performance" }

export default function Page() {
  return (
    <>
      <PageHeader title="Performance" description="Your last 30 days." />
      <DoctorPerformance />
    </>
  )
}
