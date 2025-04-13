import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Lightbulb, ArrowRight } from "lucide-react"

// Mock optimization recommendations
const optimizationRecommendations = [
  {
    id: "opt_1",
    title: "Consolidate Similar Agents",
    description: "Merge 3 similar customer support agents to reduce redundancy",
    impact: "high",
    savings: "$450/month",
    effort: "medium",
    category: "agents",
  },
  {
    id: "opt_2",
    title: "Optimize Model Selection",
    description: "Switch non-critical tasks from GPT-4o to GPT-3.5 Turbo",
    impact: "high",
    savings: "$650/month",
    effort: "low",
    category: "models",
  },
  {
    id: "opt_3",
    title: "Implement Caching",
    description: "Cache common responses to reduce redundant API calls",
    impact: "medium",
    savings: "$320/month",
    effort: "medium",
    category: "infrastructure",
  },
  {
    id: "opt_4",
    title: "Adjust Token Limits",
    description: "Reduce max tokens for specific workflows",
    impact: "low",
    savings: "$180/month",
    effort: "low",
    category: "configuration",
  },
  {
    id: "opt_5",
    title: "Batch Processing",
    description: "Implement batch processing for data analysis tasks",
    impact: "medium",
    savings: "$280/month",
    effort: "high",
    category: "infrastructure",
  },
]

// Get impact badge
const getImpactBadge = (impact: string) => {
  switch (impact) {
    case "high":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
          High Impact
        </Badge>
      )
    case "medium":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20">
          Medium Impact
        </Badge>
      )
    case "low":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
          Low Impact
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

// Get effort badge
const getEffortBadge = (effort: string) => {
  switch (effort) {
    case "low":
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
          Low Effort
        </Badge>
      )
    case "medium":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20">
          Medium Effort
        </Badge>
      )
    case "high":
      return (
        <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">
          High Effort
        </Badge>
      )
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

export function CostOptimization() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cost Optimization</CardTitle>
        <CardDescription>Recommendations to reduce costs</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Optimization Score</div>
            <div className="text-sm font-medium">72/100</div>
          </div>
          <Progress value={72} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Needs Improvement</span>
            <span>Good</span>
            <span>Excellent</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Potential Monthly Savings</div>
            <div className="text-sm font-medium text-green-500">$1,880</div>
          </div>
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Implemented Savings</div>
            <div className="text-sm font-medium text-green-500">$850</div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="text-sm font-medium">Recommendations</div>
          {optimizationRecommendations.map((recommendation) => (
            <div key={recommendation.id} className="border rounded-lg p-3 space-y-2">
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <Lightbulb className="h-5 w-5 text-amber-500" />
                </div>
                <div className="space-y-1">
                  <div className="font-medium">{recommendation.title}</div>
                  <p className="text-sm text-muted-foreground">{recommendation.description}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {getImpactBadge(recommendation.impact)}
                    {getEffortBadge(recommendation.effort)}
                    <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                      {recommendation.savings}
                    </Badge>
                  </div>
                </div>
              </div>
              <Button variant="outline" size="sm" className="w-full">
                Implement <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <Button className="w-full">View All Recommendations</Button>
        </div>
      </CardContent>
    </Card>
  )
}
