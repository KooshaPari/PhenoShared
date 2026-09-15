import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Filter, RefreshCw, Download, Maximize2, SlidersHorizontal, Layers, Camera } from "lucide-react"

export function Network3DControls() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm">
        <RefreshCw className="mr-2 h-4 w-4" />
        Refresh
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <Filter className="mr-2 h-4 w-4" />
            Filter
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          <DropdownMenuLabel>Filter Network</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem>Show All</DropdownMenuItem>
            <DropdownMenuItem>Only Agents</DropdownMenuItem>
            <DropdownMenuItem>Only Services</DropdownMenuItem>
            <DropdownMenuItem>Only Active</DropdownMenuItem>
            <DropdownMenuItem>Only Issues</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button variant="outline" size="sm">
        <Layers className="mr-2 h-4 w-4" />
        Layers
      </Button>

      <Button variant="outline" size="sm">
        <Camera className="mr-2 h-4 w-4" />
        Camera
      </Button>

      <Button variant="outline" size="sm">
        <SlidersHorizontal className="mr-2 h-4 w-4" />
        Layout
      </Button>

      <Button variant="outline" size="sm">
        <Download className="mr-2 h-4 w-4" />
        Export
      </Button>

      <Button variant="outline" size="sm">
        <Maximize2 className="mr-2 h-4 w-4" />
        Fullscreen
      </Button>
    </div>
  )
}
