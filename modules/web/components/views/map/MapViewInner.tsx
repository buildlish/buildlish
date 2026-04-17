import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { MapPin } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { serverSearch, type SearchParams } from '@/lib/searchApi'

// Fix default marker icons (leaflet CSS issue with bundlers)
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

interface MapViewInnerProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

const LAT_PATTERNS = ['latitude', 'lat', 'y', 'geo_lat']
const LNG_PATTERNS = ['longitude', 'lng', 'lon', 'x', 'geo_lng']

const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId', 'company_id', 'companyId',
])

const DEFAULT_CENTER: [number, number] = [24.7, 46.7] // Riyadh
const DEFAULT_ZOOM = 6

/** Auto-fit map bounds to markers */
function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap()

  useEffect(() => {
    if (positions.length === 0) return
    if (positions.length === 1) {
      map.setView(positions[0], 13)
    } else {
      const bounds = L.latLngBounds(positions.map(p => L.latLng(p[0], p[1])))
      map.fitBounds(bounds, { padding: [40, 40] })
    }
  }, [map, positions])

  return null
}

export const MapViewInner: React.FC<MapViewInnerProps> = ({
  definition,
  token,
  onNavigate,
  searchParams,
}) => {
  const { t } = useTranslation()
  const [records, setRecords] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fields: Record<string, any> = definition.fields || {}
  const fieldNames = Object.keys(fields)

  // Auto-detect lat/lng fields
  const latField = useMemo(() => {
    if (definition.latField) return definition.latField
    return fieldNames.find(f => LAT_PATTERNS.includes(f.toLowerCase()))
  }, [definition.latField, fieldNames])

  const lngField = useMemo(() => {
    if (definition.lngField) return definition.lngField
    return fieldNames.find(f => LNG_PATTERNS.includes(f.toLowerCase()))
  }, [definition.lngField, fieldNames])

  // Title field for marker popup
  const titleField = useMemo(() => {
    if (definition.titleField) return definition.titleField
    if (fields.name) return 'name'
    if (fields.title) return 'title'
    return fieldNames.find(f => !SYSTEM_FIELDS.has(f) && fields[f]?.type === 'string') || 'name'
  }, [definition.titleField, fields, fieldNames])

  // Summary fields for popup (up to 3)
  const summaryFields = useMemo(() => {
    return fieldNames
      .filter(f => !SYSTEM_FIELDS.has(f) && f !== titleField && f !== latField && f !== lngField)
      .slice(0, 3)
  }, [fieldNames, titleField, latField, lngField])

  const searchParamsKey = searchParams ? JSON.stringify(searchParams) : ''

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true)
      const result = await serverSearch(
        definition.model,
        { ...searchParams, limit: 500 },
        token,
      )
      setRecords(result.data || [])
    } catch (err) {
      console.error('MapView fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [definition.model, token, searchParamsKey])

  useEffect(() => { fetchRecords() }, [fetchRecords])

  // No lat/lng fields detected
  if (!latField || !lngField) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
        <MapPin className="h-12 w-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">No location fields detected</p>
        <p className="text-sm mt-1">
          This model needs latitude/longitude fields (e.g. <code>lat</code>, <code>lng</code>).
        </p>
      </div>
    )
  }

  if (loading) {
    return <Skeleton className="h-full w-full rounded-lg" />
  }

  // Filter records that have valid lat/lng
  const markersData = records
    .filter(r => r[latField] != null && r[lngField] != null)
    .map(r => ({
      id: r.id,
      lat: parseFloat(r[latField]),
      lng: parseFloat(r[lngField]),
      title: r[titleField] || t('base.field.untitled'),
      record: r,
    }))
    .filter(m => !isNaN(m.lat) && !isNaN(m.lng))

  const positions: [number, number][] = markersData.map(m => [m.lat, m.lng])

  return (
    <div className="h-full w-full rounded-lg overflow-hidden border">
      <MapContainer
        center={positions[0] || DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="h-full w-full"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds positions={positions} />

        {markersData.map(marker => (
          <Marker key={marker.id} position={[marker.lat, marker.lng]}>
            <Popup>
              <div className="min-w-[160px]">
                <p className="font-semibold text-sm mb-1">{marker.title}</p>
                {summaryFields.map(f => {
                  const val = marker.record[f]
                  if (val == null || val === '') return null
                  return (
                    <p key={f} className="text-xs text-gray-600">
                      <span className="font-medium">{fields[f]?.string || f}:</span>{' '}
                      {String(val).slice(0, 50)}
                    </p>
                  )
                })}
                {onNavigate && (
                  <button
                    className="text-xs text-blue-600 hover:underline mt-2 block"
                    onClick={() => onNavigate('form', marker.id)}
                  >
                    {t('base.view.open_record')}
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {markersData.length === 0 && !loading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-background/80 rounded-lg px-6 py-4 text-center">
            <MapPin className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {searchParams?.search ? t('base.view.no_results') : 'No records with location data'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
