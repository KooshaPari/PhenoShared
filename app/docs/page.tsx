import { DocsHeader } from "@/components/docs/docs-header"
import { DocsCategories } from "@/components/docs/docs-categories"
import { DocsFeatured } from "@/components/docs/docs-featured"

export default function DocsPage() {
  return (
    <div className="space-y-6">
      <DocsHeader />
      <DocsFeatured />
      <DocsCategories />
    </div>
  )
}
