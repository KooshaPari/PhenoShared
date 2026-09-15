"use client"
import { HelpCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const shortcuts = [
  { key: "⌘ K", description: "Open search" },
  { key: "⌘ /", description: "Open keyboard shortcuts" },
  { key: "⌘ .", description: "Toggle sidebar" },
  { key: "⌘ D", description: "Toggle dark mode" },
  { key: "⌘ N", description: "Create new agent" },
  { key: "⌘ W", description: "Create new workflow" },
  { key: "⌘ S", description: "Save current work" },
  { key: "⌘ R", description: "Refresh data" },
  { key: "⌘ H", description: "Go to home" },
  { key: "⌘ A", description: "Go to agents" },
  { key: "⌘ P", description: "Go to projects" },
  { key: "⌘ M", description: "Go to models" },
  { key: "⌘ L", description: "Go to logs" },
  { key: "⌘ ?", description: "Open help center" },
]

export function KeyboardShortcuts() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <HelpCircle className="h-5 w-5" />
          <span className="sr-only">Keyboard shortcuts</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>Use these keyboard shortcuts to quickly navigate the dashboard.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4 py-4">
          {shortcuts.map((shortcut, index) => (
            <div key={index} className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{shortcut.description}</span>
              <kbd className="pointer-events-none inline-flex h-6 select-none items-center gap-1 rounded border bg-muted px-2 font-mono text-sm font-medium">
                {shortcut.key}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
