"use client"

import type React from "react"
import { useState } from "react"
import { MessageSquare, ThumbsDown, ThumbsUp, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"

export function FeedbackCollector() {
  const [isOpen, setIsOpen] = useState(false)
  const [feedbackType, setFeedbackType] = useState<"positive" | "negative" | null>(null)
  const [feedbackText, setFeedbackText] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Toggle feedback form
  const toggleFeedback = () => {
    setIsOpen(!isOpen)

    // Reset form when opening
    if (!isOpen) {
      setFeedbackType(null)
      setFeedbackText("")
    }
  }

  // Set feedback type
  const selectFeedbackType = (type: "positive" | "negative") => {
    setFeedbackType(type)
  }

  // Handle feedback text change
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setFeedbackText(e.target.value)
  }

  // Submit feedback
  const submitFeedback = async () => {
    if (!feedbackType) {
      toast({
        title: "Please select a feedback type",
        description: "Let us know if your feedback is positive or negative",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)

    try {
      // In a real implementation, you would send this to your API
      // await api.feedback.submit({
      //   type: feedbackType,
      //   message: feedbackText,
      //   url: window.location.pathname,
      // });

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000))

      toast({
        title: "Feedback Submitted",
        description: "Thank you for your feedback!",
      })

      // Close the feedback form
      setIsOpen(false)
      setFeedbackType(null)
      setFeedbackText("")
    } catch (error) {
      console.error("Error submitting feedback:", error)
      toast({
        title: "Submission Failed",
        description: "There was an error submitting your feedback. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      {/* Feedback Button */}
      <Button
        variant="outline"
        size="icon"
        className="fixed bottom-4 left-4 z-50 rounded-full h-10 w-10 shadow-md"
        onClick={toggleFeedback}
      >
        <MessageSquare className="h-5 w-5" />
      </Button>

      {/* Feedback Form */}
      {isOpen && (
        <div className="fixed bottom-16 left-4 z-50">
          <Card className="w-[300px] shadow-lg">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Send Feedback</CardTitle>
                <Button variant="ghost" size="icon" onClick={toggleFeedback} className="h-6 w-6">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center gap-4">
                <Button
                  variant={feedbackType === "positive" ? "default" : "outline"}
                  size="sm"
                  className="flex items-center gap-1"
                  onClick={() => selectFeedbackType("positive")}
                >
                  <ThumbsUp className="h-4 w-4" />
                  <span>Positive</span>
                </Button>
                <Button
                  variant={feedbackType === "negative" ? "default" : "outline"}
                  size="sm"
                  className="flex items-center gap-1"
                  onClick={() => selectFeedbackType("negative")}
                >
                  <ThumbsDown className="h-4 w-4" />
                  <span>Negative</span>
                </Button>
              </div>
              <Textarea
                placeholder="Tell us about your experience..."
                value={feedbackText}
                onChange={handleTextChange}
                rows={3}
              />
            </CardContent>
            <CardFooter>
              <Button className="w-full" onClick={submitFeedback} disabled={isSubmitting}>
                {isSubmitting ? "Submitting..." : "Submit Feedback"}
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </>
  )
}
