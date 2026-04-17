import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Delete, Check } from "lucide-react"

interface NumberPadProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  /** Show decimal point button (default: true) */
  decimal?: boolean
  /** Max decimal places */
  maxDecimals?: number
  /** Max value */
  max?: number
  /** Label shown above the display */
  label?: string
  /** Prefix shown in display (e.g., "$", "SAR") */
  prefix?: string
  className?: string
}

function NumberPad({
  value,
  onChange,
  onSubmit,
  decimal = true,
  maxDecimals,
  max,
  label,
  prefix,
  className,
}: NumberPadProps) {
  const clampValue = React.useCallback(
    (raw: string): string => {
      if (raw === "" || raw === "-" || raw === "." || raw === "-.") return raw
      const num = parseFloat(raw)
      if (isNaN(num)) return value
      if (max !== undefined && num > max) return value
      if (max !== undefined && num < -max) return value
      return raw
    },
    [max, value]
  )

  const canAddDecimal = React.useCallback(
    (current: string): boolean => {
      if (!decimal) return false
      if (current.includes(".")) return false
      return true
    },
    [decimal]
  )

  const exceedsMaxDecimals = React.useCallback(
    (current: string): boolean => {
      if (maxDecimals === undefined) return false
      const dotIndex = current.indexOf(".")
      if (dotIndex === -1) return false
      const currentDecimals = current.length - dotIndex - 1
      return currentDecimals >= maxDecimals
    },
    [maxDecimals]
  )

  const appendDigit = React.useCallback(
    (digit: string) => {
      if (exceedsMaxDecimals(value)) return
      const next = value === "0" && digit !== "00" ? digit : value + digit
      onChange(clampValue(next))
    },
    [value, onChange, clampValue, exceedsMaxDecimals]
  )

  const appendDoubleZero = React.useCallback(() => {
    if (value === "" || value === "0") {
      onChange("0")
      return
    }
    // Check if adding "00" would exceed max decimals
    const dotIndex = value.indexOf(".")
    if (dotIndex !== -1 && maxDecimals !== undefined) {
      const currentDecimals = value.length - dotIndex - 1
      if (currentDecimals >= maxDecimals) return
      if (currentDecimals + 2 > maxDecimals) {
        // Can only add one zero
        onChange(clampValue(value + "0"))
        return
      }
    }
    onChange(clampValue(value + "00"))
  }, [value, onChange, clampValue, maxDecimals])

  const addDecimalPoint = React.useCallback(() => {
    if (!canAddDecimal(value)) return
    onChange(value === "" ? "0." : value + ".")
  }, [value, onChange, canAddDecimal])

  const backspace = React.useCallback(() => {
    if (value.length <= 1) {
      onChange("")
      return
    }
    onChange(value.slice(0, -1))
  }, [value, onChange])

  const clear = React.useCallback(() => {
    onChange("")
  }, [onChange])

  const toggleSign = React.useCallback(() => {
    if (value === "" || value === "0") return
    if (value.startsWith("-")) {
      onChange(value.slice(1))
    } else {
      onChange(clampValue("-" + value))
    }
  }, [value, onChange, clampValue])

  const displayValue = value || "0"

  const btnBase =
    "h-14 min-w-14 rounded-lg text-lg font-medium transition-all duration-150 active:scale-95 select-none"

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Display */}
      <div className="rounded-lg border bg-muted/30 px-4 py-3">
        {label && (
          <div className="mb-1 text-xs font-medium text-muted-foreground">
            {label}
          </div>
        )}
        <div className="flex items-baseline justify-end gap-1.5">
          {prefix && (
            <span className="text-lg text-muted-foreground">{prefix}</span>
          )}
          <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight">
            {displayValue}
          </span>
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2">
        {/* Row 1 */}
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("7")}
        >
          7
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("8")}
        >
          8
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("9")}
        >
          9
        </Button>
        <Button
          type="button"
          variant="secondary"
          className={btnBase}
          onClick={backspace}
          aria-label="Backspace"
        >
          <Delete className="h-5 w-5" />
        </Button>

        {/* Row 2 */}
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("4")}
        >
          4
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("5")}
        >
          5
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("6")}
        >
          6
        </Button>
        <Button
          type="button"
          variant="secondary"
          className={btnBase}
          onClick={clear}
          aria-label="Clear"
        >
          C
        </Button>

        {/* Row 3 */}
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("1")}
        >
          1
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("2")}
        >
          2
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("3")}
        >
          3
        </Button>
        <Button
          type="button"
          variant="secondary"
          className={btnBase}
          onClick={toggleSign}
          aria-label="Toggle sign"
        >
          +/-
        </Button>

        {/* Row 4 */}
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={appendDoubleZero}
        >
          00
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          onClick={() => appendDigit("0")}
        >
          0
        </Button>
        <Button
          type="button"
          variant="outline"
          className={cn(btnBase, "hover:bg-muted")}
          disabled={!decimal}
          onClick={addDecimalPoint}
        >
          .
        </Button>
        <Button
          type="button"
          variant="default"
          className={btnBase}
          onClick={onSubmit}
          aria-label="Submit"
        >
          <Check className="h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}

export { NumberPad }
export type { NumberPadProps }
