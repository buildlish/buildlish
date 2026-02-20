import * as React from "react"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

export interface RatingProps {
  value?: number
  onChange?: (value: number) => void
  max?: number
  readonly?: boolean
  size?: "sm" | "default" | "lg"
  className?: string
}

const sizeMap = {
  sm: "h-3.5 w-3.5",
  default: "h-5 w-5",
  lg: "h-6 w-6",
}

function Rating({
  value = 0,
  onChange,
  max = 5,
  readonly = false,
  size = "default",
  className,
}: RatingProps) {
  const [hovered, setHovered] = React.useState(-1)

  const stars = Array.from({ length: max }, (_, i) => i + 1)
  const display = hovered > -1 ? hovered : value

  return (
    <div
      className={cn("inline-flex items-center gap-0.5", className)}
      onMouseLeave={() => !readonly && setHovered(-1)}
      role="radiogroup"
      aria-label="Rating"
    >
      {stars.map((star) => {
        const filled = star <= display
        return (
          <button
            key={star}
            type="button"
            disabled={readonly}
            className={cn(
              "inline-flex items-center justify-center transition-colors duration-150",
              !readonly && "cursor-pointer hover:scale-110",
              readonly && "cursor-default"
            )}
            onMouseEnter={() => !readonly && setHovered(star)}
            onClick={() => {
              if (readonly) return
              onChange?.(star === value ? 0 : star)
            }}
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} star${star !== 1 ? "s" : ""}`}
          >
            <Star
              className={cn(
                sizeMap[size],
                filled
                  ? "fill-yellow-400 text-yellow-400"
                  : "fill-transparent text-muted-foreground/40"
              )}
            />
          </button>
        )
      })}
    </div>
  )
}
Rating.displayName = "Rating"

export { Rating }
