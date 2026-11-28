import type { Metadata } from "next"
import { PackagesModule } from "@/components/modules/admin/packages"

export const metadata: Metadata = { title: "Packages" }

export default function Page() {
  return <PackagesModule />
}
