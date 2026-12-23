import { notFound } from "next/navigation"
import { Suspense } from "react"
import { PatientChart } from "@/components/modules/shared/patient-chart"
import { Skeleton } from "@/components/ui/skeleton"
import { getPatient, patients } from "@/lib/data"

/** Prerender a few charts at build time; the rest render on request. */
export function patientStaticParams() {
  return patients.slice(0, 5).map((p) => ({ id: p.id }))
}

function ChartSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  )
}

async function ResolvedChart({
  params,
  mode,
  backHref,
}: {
  params: Promise<{ id: string }>
  mode: "admin" | "doctor"
  backHref: string
}) {
  const { id } = await params
  // Patients registered this session exist only in the browser.
  if (!getPatient(id) && !id.startsWith("P-NEW-")) notFound()
  return <PatientChart patientId={id} mode={mode} backHref={backHref} />
}

export function PatientChartRoute(props: { params: Promise<{ id: string }>; mode: "admin" | "doctor"; backHref: string }) {
  return (
    <Suspense fallback={<ChartSkeleton />}>
      <ResolvedChart {...props} />
    </Suspense>
  )
}
