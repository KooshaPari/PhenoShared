import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { CheckCircle2, Clock, AlertTriangle, ArrowUpDown } from "lucide-react"

// Mock model versions data
const modelVersions = [
  {
    id: "version_1",
    model: "GPT-4o",
    version: "1.0",
    status: "active",
    releaseDate: "2023-06-01T00:00:00Z",
    changes: ["Initial release", "Improved reasoning capabilities", "Enhanced multilingual support"],
  },
  {
    id: "version_2",
    model: "Claude 3 Opus",
    version: "1.0",
    status: "active",
    releaseDate: "2023-06-05T00:00:00Z",
    changes: ["Initial release", "Advanced reasoning capabilities", "Improved context handling"],
  },
  {
    id: "version_3",
    model: "Llama 3 70B",
    version: "1.0",
    status: "active",
    releaseDate: "2023-06-08T00:00:00Z",
    changes: ["Initial release", "Open-source model", "Optimized for deployment flexibility"],
  },
  {
    id: "version_4",
    model: "GPT-3.5 Turbo",
    version: "1.0",
    status: "deprecated",
    releaseDate: "2023-01-15T00:00:00Z",
    changes: ["Initial release", "Fast response times", "Cost-effective solution"],
  },
]

// Format timestamp
const formatDate = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleDateString()
}

export function ModelVersions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Model Versions</CardTitle>
        <CardDescription>Track model versions and updates</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {modelVersions.map((version, index) => (
          <div key={version.id}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-medium">{version.model}</h3>
                  <Badge variant="outline">v{version.version}</Badge>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  {version.status === "active" ? (
                    <Badge
                      variant="outline"
                      className="bg-green-500/10 text-green-500 border-green-500/20 flex items-center gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </Badge>
                  ) : version.status === "upcoming" ? (
                    <Badge
                      variant="outline"
                      className="bg-blue-500/10 text-blue-500 border-blue-500/20 flex items-center gap-1"
                    >
                      <Clock className="h-3 w-3" /> Upcoming
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-amber-500/10 text-amber-500 border-amber-500/20 flex items-center gap-1"
                    >
                      <AlertTriangle className="h-3 w-3" /> Deprecated
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">Released: {formatDate(version.releaseDate)}</span>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <ArrowUpDown className="h-4 w-4" />
                <span className="sr-only">Compare versions</span>
              </Button>
            </div>
            <div className="mt-2 space-y-1">
              {version.changes.map((change, changeIndex) => (
                <div key={changeIndex} className="flex items-start gap-2">
                  <div className="mt-1.5 h-1 w-1 rounded-full bg-primary" />
                  <p className="text-sm">{change}</p>
                </div>
              ))}
            </div>
            {index < modelVersions.length - 1 && <Separator className="my-4" />}
          </div>
        ))}
        <Button variant="outline" className="w-full">
          View All Versions
        </Button>
      </CardContent>
    </Card>
  )
}
