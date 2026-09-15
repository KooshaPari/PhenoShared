import type { Metadata } from "next"

import { AgentCard } from "@/components/agent-card"
import { AgentHierarchy } from "@/components/agents/agent-hierarchy"
import { Shell } from "@/components/shell"
import { prisma } from "@/lib/db"
import { absoluteUrl } from "@/lib/utils"

interface AgentPageProps {
  params: {
    id: string
  }
}

export async function generateMetadata({ params }: AgentPageProps): Promise<Metadata> {
  const agent = await prisma.agent.findUnique({
    where: {
      id: params.id,
    },
  })

  if (!agent) {
    return {
      title: "Agent Not Found",
    }
  }

  return {
    title: agent.name,
    description: agent.description,
    openGraph: {
      title: agent.name,
      description: agent.description,
      url: absoluteUrl(`/agents/${agent.id}`),
      siteName: "JARVIS",
    },
  }
}

const AgentPage = async ({ params }: AgentPageProps) => {
  const agent = await prisma.agent.findUnique({
    where: {
      id: params.id,
    },
  })

  if (!agent) {
    return (
      <Shell>
        <div className="text-center">
          <h1 className="text-3xl font-bold">Agent Not Found</h1>
          <p className="text-muted-foreground">The agent you are looking for does not exist.</p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="grid gap-6">
        <div>
          <h1 className="text-3xl font-bold">{agent.name}</h1>
          <p className="text-muted-foreground">{agent.description}</p>
        </div>
        <AgentCard agent={agent} />
        <AgentHierarchy data={[agent]} />
      </div>
    </Shell>
  )
}

export default AgentPage
