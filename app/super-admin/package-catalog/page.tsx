import type { Metadata } from "next"
import { PackageCatalogModule } from "@/components/modules/admin/package-catalog"

export const metadata: Metadata = { title: "Package catalog" }

export default function Page() {
  return <PackageCatalogModule />
}
