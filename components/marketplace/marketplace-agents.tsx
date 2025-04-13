import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Star } from "lucide-react"

// Mock agent data
const agents = [
  {
    id: "1",
    name: "Data Analysis Expert",
    description: "Specialized in processing and analyzing large datasets to extract valuable insights",
    category: "Data Analysis",
    rating: 4.8,
    reviews: 124,
    price: "Free",
    model: "GPT-4o",
    creator: "AI Solutions Inc.",
    popular: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "2",
    name: "Code Review Assistant",
    description: "Analyzes code for bugs, security issues, and suggests improvements",
    category: "Development",
    rating: 4.7,
    reviews: 98,
    price: "$29/month",
    model: "Claude 3 Opus",
    creator: "DevTools Pro",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "3",
    name: "Content Writer",
    description: "Creates engaging blog posts, articles, and marketing copy",
    category: "Content Creation",
    rating: 4.9,
    reviews: 156,
    price: "$19/month",
    model: "GPT-4o",
    creator: "ContentGenius",
    popular: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "4",
    name: "Customer Support Bot",
    description: "Handles customer inquiries and provides helpful responses",
    category: "Customer Support",
    rating: 4.6,
    reviews: 87,
    price: "$39/month",
    model: "Claude 3 Sonnet",
    creator: "SupportAI",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "5",
    name: "Research Assistant",
    description: "Conducts in-depth research on any topic and compiles findings",
    category: "Research",
    rating: 4.9,
    reviews: 112,
    price: "$49/month",
    model: "GPT-4o",
    creator: "ResearchLabs",
    popular: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "6",
    name: "E-commerce Manager",
    description: "Manages inventory, analyzes sales data, and optimizes product listings",
    category: "E-commerce",
    rating: 4.7,
    reviews: 76,
    price: "$59/month",
    model: "Claude 3 Opus",
    creator: "ShopSmart AI",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "7",
    name: "Meeting Summarizer",
    description: "Transcribes and summarizes meetings, highlighting key points and action items",
    category: "Business",
    rating: 4.8,
    reviews: 92,
    price: "$24/month",
    model: "GPT-4o",
    creator: "ProductivityAI",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "8",
    name: "Legal Document Analyzer",
    description: "Reviews legal documents, identifies risks, and suggests improvements",
    category: "Legal",
    rating: 4.6,
    reviews: 64,
    price: "$79/month",
    model: "Claude 3 Opus",
    creator: "LegalTech Solutions",
    popular: false,
    icon: "/placeholder.svg?height=40&width=40",
  },
  {
    id: "9",
    name: "Social Media Manager",
    description: "Creates and schedules social media posts, analyzes engagement",
    category: "Marketing",
    rating: 4.7,
    reviews: 108,
    price: "$34/month",
    model: "GPT-4o",
    creator: "SocialGenius",
    popular: true,
    icon: "/placeholder.svg?height=40&width=40",
  },
]

export function MarketplaceAgents() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Available Agents</h2>
        <div className="text-sm text-muted-foreground">Showing 9 of 48 agents</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {agents.map((agent) => (
          <Card key={agent.id} className="flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 rounded-md">
                    <AvatarImage src={agent.icon || "/placeholder.svg"} alt={agent.name} />
                    <AvatarFallback className="rounded-md">{agent.name.substring(0, 2)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <CardTitle className="text-lg">{agent.name}</CardTitle>
                    <CardDescription>{agent.category}</CardDescription>
                  </div>
                </div>
                {agent.popular && <Badge>Popular</Badge>}
              </div>
            </CardHeader>
            <CardContent className="flex-grow">
              <p className="text-sm">{agent.description}</p>
              <div className="flex items-center mt-4 text-sm">
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < Math.floor(agent.rating) ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"
                      }`}
                    />
                  ))}
                </div>
                <span className="ml-2">
                  {agent.rating} ({agent.reviews})
                </span>
              </div>
              <div className="flex justify-between mt-4 text-sm">
                <span className="font-medium">{agent.price}</span>
                <span className="text-muted-foreground">Model: {agent.model}</span>
              </div>
            </CardContent>
            <CardFooter className="pt-2">
              <Button className="w-full">Deploy Agent</Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="flex justify-center mt-6">
        <Button variant="outline">Load More</Button>
      </div>
    </div>
  )
}
