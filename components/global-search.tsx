"use client"

import * as React from "react"
import type { DialogProps } from "@radix-ui/react-dialog"
import { Command as CommandPrimitive } from "cmdk"
import { Search } from "lucide-react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"

export function GlobalSearch({ ...props }: DialogProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  // Mock search results
  const searchResults = React.useMemo(() => {
    if (!search) return []

    const query = search.toLowerCase()
    return [
      {
        type: "agent",
        name: "Customer Support Agent",
        description: "Handles customer inquiries and support tickets",
        path: "/agents/1",
      },
      {
        type: "workflow",
        name: "Data Processing Pipeline",
        description: "Processes and analyzes incoming data",
        path: "/workflows/2",
      },
      {
        type: "document",
        name: "Agent Development Guide",
        description: "Documentation for creating new agents",
        path: "/docs/agent-development",
      },
      {
        type: "model",
        name: "GPT-4o",
        description: "Large language model from OpenAI",
        path: "/models",
      },
      {
        type: "project",
        name: "Customer Insights",
        description: "Project for analyzing customer feedback",
        path: "/projects/3",
      },
    ].filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query),
    )
  }, [search])

  // Handle keyboard shortcut (Ctrl+K or Cmd+K)
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "agent":
        return "🤖"
      case "workflow":
        return "🔄"
      case "document":
        return "📄"
      case "model":
        return "🧠"
      case "project":
        return "📁"
      default:
        return "📌"
    }
  }

  return (
    <>
      <Button
        variant="outline"
        className="relative h-9 w-full justify-start rounded-[0.5rem] bg-background text-sm font-normal text-muted-foreground shadow-none sm:pr-12 md:w-40 lg:w-64"
        onClick={() => setOpen(true)}
        {...props}
      >
        <span className="inline-flex">
          <Search className="mr-2 h-4 w-4" />
          Search...
        </span>
        <kbd className="pointer-events-none absolute right-1.5 top-1.5 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-0 max-w-2xl">
          <CommandPrimitive className="overflow-hidden rounded-lg border shadow-md">
            <div className="flex items-center border-b px-3" cmdk-input-wrapper="">
              <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Search across the dashboard..."
              />
            </div>
            <ScrollArea className="max-h-[50vh]">
              {searchResults.length > 0 ? (
                <div className="p-2">
                  {searchResults.map((result, index) => (
                    <div
                      key={index}
                      className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-3 text-sm outline-none hover:bg-accent hover:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                      onClick={() => {
                        setOpen(false)
                        // In a real app, you would use router.push(result.path)
                        console.log(`Navigating to ${result.path}`)
                      }}
                    >
                      <div className="flex flex-1 items-start gap-2 truncate">
                        <span className="text-lg">{getTypeIcon(result.type)}</span>
                        <div className="flex flex-col">
                          <span className="font-medium">{result.name}</span>
                          <span className="text-xs text-muted-foreground">{result.description}</span>
                          <div className="mt-1">
                            <Badge variant="outline" className="text-xs">
                              {result.type}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : search ? (
                <p className="p-4 text-center text-sm text-muted-foreground">No results found.</p>
              ) : (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  <p className="mb-2">Search for agents, workflows, documents, and more.</p>
                  <p>Try searching for "agent", "workflow", or "document".</p>
                </div>
              )}
            </ScrollArea>
          </CommandPrimitive>
        </DialogContent>
      </Dialog>
    </>
  )
}
