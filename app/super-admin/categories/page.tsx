import type { Metadata } from "next"
import { CategoriesModule } from "@/components/modules/admin/categories"

export const metadata: Metadata = { title: "Categories" }

export default function Page() {
  return <CategoriesModule />
}
