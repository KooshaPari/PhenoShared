import { Button } from "@/components/ui/button"
import { Database, Code, MessageSquare, FileText, BarChart3, Globe, ShoppingCart, Shield } from "lucide-react"

export function IntegrationCategories() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-medium">Categories</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-4">
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Database className="h-6 w-6" />
          <span>Databases</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Code className="h-6 w-6" />
          <span>Development</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <MessageSquare className="h-6 w-6" />
          <span>Communication</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <FileText className="h-6 w-6" />
          <span>Documents</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <BarChart3 className="h-6 w-6" />
          <span>Analytics</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Globe className="h-6 w-6" />
          <span>Web Services</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <ShoppingCart className="h-6 w-6" />
          <span>E-commerce</span>
        </Button>
        <Button variant="outline" className="h-auto flex flex-col gap-2 p-4">
          <Shield className="h-6 w-6" />
          <span>Security</span>
        </Button>
      </div>
    </div>
  )
}
