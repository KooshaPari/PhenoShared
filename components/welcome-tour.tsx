"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/contexts/auth-context"

// Tour steps
const tourSteps = [
  {
    id: "welcome",
    title: "Welcome to MCP Agent Dashboard",
    description: "This tour will guide you through the main features of the dashboard.",
    path: "/",
  },
  {
    id: "agents",
    title: "Manage Your Agents",
    description: "View, create, and manage your AI agents from this page.",
    path: "/agents",
  },
  {
    id: "workflows",
    title: "Create Workflows",
    description: "Design and manage workflows that connect your agents together.",
    path: "/workflows",
  },
  {
    id: "analytics",
    title: "Monitor Performance",
    description: "Track the performance of your agents and workflows with detailed analytics.",
    path: "/analytics",
  },
  {
    id: "marketplace",
    title: "Discover New Agents",
    description: "Browse the marketplace to find and deploy pre-built agents.",
    path: "/marketplace",
  },
]

export function WelcomeTour() {
  const [isVisible, setIsVisible] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [hasSeenTour, setHasSeenTour] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthenticated } = useAuth()

  // Check if user has seen the tour
  useEffect(() => {
    if (isAuthenticated && user) {
      const tourSeen = localStorage.getItem("welcome_tour_seen")

      if (!tourSeen) {
        setIsVisible(true)
        setHasSeenTour(false)
      } else {
        setHasSeenTour(true)
      }
    }
  }, [isAuthenticated, user])

  // Handle next step
  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      const nextStep = currentStep + 1
      setCurrentStep(nextStep)

      // Navigate to the next step's path
      if (pathname !== tourSteps[nextStep].path) {
        router.push(tourSteps[nextStep].path)
      }
    } else {
      // End of tour
      completeTour()
    }
  }

  // Handle previous step
  const handlePrevious = () => {
    if (currentStep > 0) {
      const prevStep = currentStep - 1
      setCurrentStep(prevStep)

      // Navigate to the previous step's path
      if (pathname !== tourSteps[prevStep].path) {
        router.push(tourSteps[prevStep].path)
      }
    }
  }

  // Complete the tour
  const completeTour = () => {
    setIsVisible(false)
    localStorage.setItem("welcome_tour_seen", "true")
    setHasSeenTour(true)
  }

  // Skip the tour
  const skipTour = () => {
    completeTour()
  }

  // If tour is not visible or user has seen it, don't render anything
  if (!isVisible || hasSeenTour) {
    return null
  }

  const currentTourStep = tourSteps[currentStep]

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Card className="w-[350px] shadow-lg">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{currentTourStep.title}</CardTitle>
            <Button variant="ghost" size="icon" onClick={skipTour} className="h-6 w-6">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <CardDescription>
            Step {currentStep + 1} of {tourSteps.length}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>{currentTourStep.description}</p>
        </CardContent>
        <CardFooter className="flex justify-between pt-2">
          <Button variant="outline" size="sm" onClick={handlePrevious} disabled={currentStep === 0}>
            Previous
          </Button>
          <Button variant="default" size="sm" onClick={handleNext}>
            {currentStep === tourSteps.length - 1 ? "Finish" : "Next"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
