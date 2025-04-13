"use client"

import { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ShellProps extends React.HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  layout?: "default" | "dashboard" | "auth"
  className?: string
}

export function Shell({
  children,
  layout = "default",
  className,
  ...props
}: ShellProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8",
        layout === "dashboard" && "px-2 py-4 md:px-4 md:py-6",
        layout === "auth" && "flex min-h-[calc(100vh-theme(spacing.16))] flex-col justify-center py-12",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
