import React, { Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { SearchParams } from '@/lib/searchApi'

const MapViewInner = React.lazy(() =>
  import('./MapViewInner').then(m => ({ default: m.MapViewInner }))
)

interface MapViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

export const MapView: React.FC<MapViewProps> = (props) => {
  return (
    <Suspense fallback={<Skeleton className="h-full w-full rounded-lg" />}>
      <MapViewInner {...props} />
    </Suspense>
  )
}
