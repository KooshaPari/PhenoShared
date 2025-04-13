import { TrainingHeader } from "@/components/agents/training/training-header"
import { TrainingDashboard } from "@/components/agents/training/training-dashboard"
import { TrainingJobs } from "@/components/agents/training/training-jobs"

export default function AgentTrainingPage() {
  return (
    <div className="space-y-6">
      <TrainingHeader />
      <TrainingDashboard />
      <TrainingJobs />
    </div>
  )
}
