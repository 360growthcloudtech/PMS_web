import type { Metadata } from "next"
import { PatientChartRoute, patientStaticParams } from "@/components/modules/shared/patient-chart-route"

export const metadata: Metadata = { title: "Patient chart" }

export function generateStaticParams() {
  return patientStaticParams()
}

export default function Page({ params }: PageProps<"/super-admin/patients/[id]">) {
  return <PatientChartRoute params={params} mode="admin" backHref="/super-admin/patients" />
}
