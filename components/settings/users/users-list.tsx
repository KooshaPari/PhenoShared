import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { MoreHorizontal, Edit, UserX, Key, Shield } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

// Mock user data
const users = [
  {
    id: "1",
    name: "Alex Morgan",
    email: "alex@example.com",
    role: "Admin",
    status: "active",
    lastActive: "2 minutes ago",
    avatar: "AM",
  },
  {
    id: "2",
    name: "Jamie Chen",
    email: "jamie@example.com",
    role: "Developer",
    status: "active",
    lastActive: "15 minutes ago",
    avatar: "JC",
  },
  {
    id: "3",
    name: "Taylor Swift",
    email: "taylor@example.com",
    role: "Viewer",
    status: "active",
    lastActive: "1 hour ago",
    avatar: "TS",
  },
  {
    id: "4",
    name: "Morgan Freeman",
    email: "morgan@example.com",
    role: "Developer",
    status: "inactive",
    lastActive: "2 days ago",
    avatar: "MF",
  },
  {
    id: "5",
    name: "Riley Johnson",
    email: "riley@example.com",
    role: "Admin",
    status: "active",
    lastActive: "30 minutes ago",
    avatar: "RJ",
  },
  {
    id: "6",
    name: "Casey Kim",
    email: "casey@example.com",
    role: "Viewer",
    status: "pending",
    lastActive: "Never",
    avatar: "CK",
  },
]

export function UsersList() {
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Last Active</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={`/placeholder.svg?height=36&width=36`} alt={user.name} />
                    <AvatarFallback>{user.avatar}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">{user.name}</div>
                    <div className="text-sm text-muted-foreground">{user.email}</div>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={user.role === "Admin" ? "default" : user.role === "Developer" ? "secondary" : "outline"}
                >
                  {user.role}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge
                  variant={user.status === "active" ? "success" : user.status === "inactive" ? "secondary" : "warning"}
                >
                  {user.status}
                </Badge>
              </TableCell>
              <TableCell>{user.lastActive}</TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-8 w-8 p-0">
                      <span className="sr-only">Open menu</span>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuItem>
                      <Edit className="mr-2 h-4 w-4" /> Edit User
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Shield className="mr-2 h-4 w-4" /> Change Role
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Key className="mr-2 h-4 w-4" /> Reset Password
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive">
                      <UserX className="mr-2 h-4 w-4" /> Deactivate
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
