import * as React from "react"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export interface ErrorMessageProps extends React.HTMLAttributes<HTMLParagraphElement> {
  message?: string
}

const ErrorMessage = React.forwardRef<HTMLParagraphElement, ErrorMessageProps>(
  ({ className, message, children, ...props }, ref) => {
    const content = message || children
    if (!content) return null

    return (
      <p
        ref={ref}
        className={cn(
          "flex items-center gap-1.5 text-[0.8rem] font-medium text-destructive",
          className
        )}
        {...props}
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        {content}
      </p>
    )
  }
)
ErrorMessage.displayName = "ErrorMessage"

export { ErrorMessage }
