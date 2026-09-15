import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowRight } from "lucide-react"

export function MarketplaceFeatured() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
        <CardContent className="p-6">
          <div className="flex flex-col h-full justify-between gap-4">
            <div>
              <Badge className="mb-2">Featured</Badge>
              <h2 className="text-2xl font-bold">Enterprise Assistant Suite</h2>
              <p className="text-muted-foreground mt-2">
                A comprehensive suite of business agents designed to streamline operations, enhance productivity, and
                provide actionable insights.
              </p>
            </div>
            <div className="flex items-center justify-between mt-4">
              <div>
                <p className="text-sm font-medium">5 Specialized Agents</p>
                <p className="text-sm text-muted-foreground">4.8/5 Rating (124 reviews)</p>
              </div>
              <Button>
                Explore <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-blue-500/10 via-blue-500/5 to-background border-blue-500/20">
        <CardContent className="p-6">
          <div className="flex flex-col h-full justify-between gap-4">
            <div>
              <Badge variant="secondary" className="mb-2">
                New
              </Badge>
              <h2 className="text-2xl font-bold">Advanced Research Assistant</h2>
              <p className="text-muted-foreground mt-2">
                Powered by the latest AI models, this agent excels at in-depth research, data analysis, and generating
                comprehensive reports.
              </p>
            </div>
            <div className="flex items-center justify-between mt-4">
              <div>
                <p className="text-sm font-medium">GPT-4o Powered</p>
                <p className="text-sm text-muted-foreground">4.9/5 Rating (87 reviews)</p>
              </div>
              <Button variant="secondary">
                Explore <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
