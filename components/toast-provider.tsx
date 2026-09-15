"use client"

import type React from "react"
import { Toaster } from "@/components/ui/toaster"

// Toast Provider Component
export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  )
}
