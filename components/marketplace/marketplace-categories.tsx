import { Button } from "@/components/ui/button"
import { Brain, Code, FileText, BarChart3, MessageSquare, ShoppingCart, Briefcase, Microscope } from "lucide-react"

export function MarketplaceCategories() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-medium">Categories</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Brain className="h-6 w-6" />
          <span>AI Assistants</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Code className="h-6 w-6" />
          <span>Development</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <FileText className="h-6 w-6" />
          <span>Content Creation</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <BarChart3 className="h-6 w-6" />
          <span>Data Analysis</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <MessageSquare className="h-6 w-6" />
          <span>Customer Support</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <ShoppingCart className="h-6 w-6" />
          <span>E-commerce</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Briefcase className="h-6 w-6" />
          <span>Business</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Microscope className="h-6 w-6" />
          <span>Research</span>
        </Button>
      </div>
    </div>
  )
}
