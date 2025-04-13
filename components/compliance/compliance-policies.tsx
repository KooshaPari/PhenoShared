import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { FileText, Edit, Eye } from "lucide-react"

// Mock policies data
const policies = [
  {
    id: "policy_1",
    name: "Data Retention Policy",
    category: "Data Management",
    lastUpdated: "2023-05-10T10:30:00Z",
    status: "active",
    compliance: 95,
  },
  {
    id: "policy_2",
    name: "Access Control Policy",
    category: "Security",
    lastUpdated: "2023-06-01T14:20:00Z",
    status: "active",
    compliance: 88,
  },
  {
    id: "policy_3",
    name: "Privacy Policy",
    category: "Data Management",
    lastUpdated: "2023-04-15T09:15:00Z",
    status: "active",
    compliance: 100,
  },
  {
    id: "policy_4",
    name: "Audit Logging Policy",
    category: "Security",
    lastUpdated: "2023-05-20T16:45:00Z",
    status: "active",
    compliance: 92,
  },
  {
    id: "policy_5",
    name: "Agent Ethics Guidelines",
    category: "Ethics",
    lastUpdated: "2023-06-10T11:30:00Z",
    status: "draft",
    compliance: 0,
  },
]

// Format timestamp
const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp)
  return date.toLocaleString()
}

export function CompliancePolicies() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Compliance Policies</CardTitle>
        <CardDescription>Manage and monitor compliance policies</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Policy</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Compliance</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {policies.map((policy) => (
              <TableRow key={policy.id}>
                <TableCell>
                  <div>
                    <div className="font-medium">{policy.name}</div>
                    <div className="text-xs text-muted-foreground">Updated: {formatTimestamp(policy.lastUpdated)}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{policy.category}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={policy.status === "active" ? "success" : "secondary"}>{policy.status}</Badge>
                </TableCell>
                <TableCell>
                  {policy.status === "active" ? (
                    <div className="flex items-center gap-2">
                      <Progress value={policy.compliance} className="h-2 w-16" />
                      <span className="text-sm">{policy.compliance}%</span>
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Eye className="h-4 w-4" />
                      <span className="sr-only">View</span>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Edit className="h-4 w-4" />
                      <span className="sr-only">Edit</span>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <FileText className="h-4 w-4" />
                      <span className="sr-only">Report</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex justify-end mt-4">
          <Button variant="outline">
            <FileText className="mr-2 h-4 w-4" />
            Add New Policy
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
