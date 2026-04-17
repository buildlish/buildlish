/** 10-color palette for charts, works in light and dark mode */
export const CHART_COLORS = [
  'hsl(220, 70%, 50%)',
  'hsl(160, 60%, 45%)',
  'hsl(30, 80%, 55%)',
  'hsl(280, 65%, 55%)',
  'hsl(350, 65%, 55%)',
  'hsl(190, 70%, 45%)',
  'hsl(45, 85%, 50%)',
  'hsl(120, 50%, 45%)',
  'hsl(260, 55%, 60%)',
  'hsl(10, 70%, 55%)',
]

export function getChartColor(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length]!
}
