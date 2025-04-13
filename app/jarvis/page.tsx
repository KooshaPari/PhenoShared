import { JarvisChat } from "@/components/jarvis/jarvis-chat"
import { JarvisHeader } from "@/components/jarvis/jarvis-header"

export default function JarvisPage() {
  return (
    <div className="flex flex-col h-[calc(100vh-theme(spacing.16)-theme(spacing.12))]">
      <JarvisHeader />
      <JarvisChat />
    </div>
  )
}
