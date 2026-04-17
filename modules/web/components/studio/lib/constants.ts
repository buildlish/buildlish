import type { LucideIcon } from 'lucide-react'
import {
  Type, Hash, Calendar, ToggleLeft, Link, Palette,
  Pencil, MousePointer2, SquareAsterisk, Globe, Image,
  Layout, Zap, Box, Mail, Phone, Code2, FileText, Star, Lock,
} from 'lucide-react'

export const ELEMENT_TYPE_ICONS: Record<string, LucideIcon> = {
  field: Type,
  group: Layout,
  tab: SquareAsterisk,
  view: Globe,
  component: Box,
  slot: Zap,
  widget: Palette,
  action: MousePointer2,
  layout: Layout,
  element: Box,
}

export const FIELD_TYPE_ICONS: Record<string, LucideIcon> = {
  string: Type,
  char: Type,
  varchar: Type,
  integer: Hash,
  number: Hash,
  decimal: Hash,
  float: Hash,
  money: Hash,
  boolean: ToggleLeft,
  date: Calendar,
  datetime: Calendar,
  time: Calendar,
  many2one: Link,
  relation: Link,
  one2many: Link,
  many2many: Link,
  email: Mail,
  phone: Phone,
  url: Globe,
  selection: ToggleLeft,
  enum: ToggleLeft,
  color: Palette,
  json: Code2,
  jsonb: Code2,
  text: FileText,
  html: FileText,
  file: Image,
  image: Image,
  rating: Star,
  password: Lock,
  slug: Type,
  uuid: Type,
}

export const WIDGET_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'image', label: 'Image' },
  { value: 'many2many_tags', label: 'Tags' },
  { value: 'statusbar', label: 'Status Bar' },
  { value: 'monetary', label: 'Monetary' },
  { value: 'percentage', label: 'Percentage' },
  { value: 'progress', label: 'Progress Bar' },
  { value: 'color_picker', label: 'Color Picker' },
  { value: 'star_rating', label: 'Star Rating' },
  { value: 'badge', label: 'Badge' },
  { value: 'html', label: 'Rich Text' },
] as const

export const SYSTEM_FIELDS = new Set([
  'id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy',
  'created_at', 'updated_at', 'deleted_at', 'created_by', 'updated_by',
  'tenantId', 'tenant_id',
])

export function getElementIcon(type: string, subType?: string): LucideIcon {
  if (subType && FIELD_TYPE_ICONS[subType]) return FIELD_TYPE_ICONS[subType]
  return ELEMENT_TYPE_ICONS[type] || Box
}
