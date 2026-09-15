import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

// Mock documentation categories
const categories = [
  {
    id: "1",
    title: "Getting Started",
    description: "Essential guides to get started with the platform",
    articles: [
      { id: "1-1", title: "Introduction to MCP Dashboard" },
      { id: "1-2", title: "Dashboard Navigation" },
      { id: "1-3", title: "User Account Setup" },
      { id: "1-4", title: "System Requirements" },
    ],
  },
  {
    id: "2",
    title: "Agents",
    description: "Everything about creating and managing agents",
    articles: [
      { id: "2-1", title: "Creating Your First Agent" },
      { id: "2-2", title: "Agent Configuration Options" },
      { id: "2-3", title: "Agent Capabilities" },
      { id: "2-4", title: "Agent Performance Monitoring" },
    ],
  },
  {
    id: "3",
    title: "Workflows",
    description: "Design and manage agent workflows",
    articles: [
      { id: "3-1", title: "Workflow Designer Basics" },
      { id: "3-2", title: "Creating Multi-Agent Workflows" },
      { id: "3-3", title: "Workflow Execution and Monitoring" },
      { id: "3-4", title: "Workflow Templates" },
    ],
  },
  {
    id: "4",
    title: "MCP Platform",
    description: "Working with the Model Context Protocol",
    articles: [
      { id: "4-1", title: "MCP Architecture Overview" },
      { id: "4-2", title: "Setting Up MCP Servers" },
      { id: "4-3", title: "MCP Integrations" },
      { id: "4-4", title: "Troubleshooting MCP Issues" },
    ],
  },
  {
    id: "5",
    title: "Agent Hierarchy",
    description: "Hierarchical and pod-based agent orchestration",
    articles: [
      { id: "5-1", title: "Hierarchical Agent Structure" },
      { id: "5-2", title: "Creating Agent Pods" },
      { id: "5-3", title: "Agent Roles and Responsibilities" },
      { id: "5-4", title: "Cross-Functional Agent Teams" },
    ],
  },
  {
    id: "6",
    title: "Hybrid Autonomy",
    description: "Configure agent autonomy and human oversight",
    articles: [
      { id: "6-1", title: "Autonomy Levels Explained" },
      { id: "6-2", title: "Setting Up Escalation Policies" },
      { id: "6-3", title: "Human-in-the-Loop Configuration" },
      { id: "6-4", title: "Autonomy Metrics and Monitoring" },
    ],
  },
  {
    id: "7",
    title: "Analytics & Reporting",
    description: "Monitor and analyze system performance",
    articles: [
      { id: "7-1", title: "Dashboard Analytics Overview" },
      { id: "7-2", title: "Custom Reports" },
      { id: "7-3", title: "Performance Metrics" },
      { id: "7-4", title: "Data Export and Integration" },
    ],
  },
  {
    id: "8",
    title: "Advanced Topics",
    description: "Advanced features and configurations",
    articles: [
      { id: "8-1", title: "API Documentation" },
      { id: "8-2", title: "Custom Integrations" },
      { id: "8-3", title: "Security Best Practices" },
      { id: "8-4", title: "Scaling Your Agent Ecosystem" },
    ],
  },
]

export function DocsCategories() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-medium">Documentation Categories</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((category) => (
          <Card key={category.id}>
            <CardHeader>
              <CardTitle>{category.title}</CardTitle>
              <CardDescription>{category.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {category.articles.map((article) => (
                  <li key={article.id}>
                    <Button variant="link" className="p-0 h-auto text-sm">
                      {article.title}
                    </Button>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" className="mt-4 p-0 h-auto">
                View All <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
