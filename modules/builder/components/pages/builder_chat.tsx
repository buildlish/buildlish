import { TooltipProvider } from '@/components/ui/tooltip'
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@/components/ui/resizable'
import { useBuilderChat } from '../../hooks/useBuilderChat'
import { LandingView } from '../chat/LandingView'
import { ChatHeader } from '../chat/ChatHeader'
import { MessageList } from '../chat/MessageList'
import { ChatInput } from '../chat/ChatInput'
import { CodePanel } from '../artifacts/CodePanel'
import type { PageProps } from '../../types/builder'

export default function BuilderChat({ token, user }: PageProps) {
  const chat = useBuilderChat(token)

  if (!chat.activeConvId) {
    return <LandingView {...chat} />
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-col h-full bg-background overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
          {/* Left: Chat */}
          <ResizablePanel defaultSize={38} minSize={25} className="flex flex-col min-h-0">
            <ChatHeader {...chat} />
            <MessageList {...chat} />
            <ChatInput {...chat} />
          </ResizablePanel>

          <ResizableHandle className="w-[1px] bg-border/50 hover:bg-primary/50 transition-colors" />

          {/* Right: Code/Preview */}
          <ResizablePanel defaultSize={62} minSize={35} className="flex flex-col min-h-0 bg-muted/5">
            <CodePanel {...chat} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </TooltipProvider>
  )
}

export const fullPage = true
