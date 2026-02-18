import { HeroBlock } from './HeroBlock'
import { FeaturesBlock } from './FeaturesBlock'
import { PricingBlock } from './PricingBlock'
import { CTABlock } from './CTABlock'
import { GalleryBlock } from './GalleryBlock'
import { TestimonialsBlock } from './TestimonialsBlock'
import { ContactBlock } from './ContactBlock'
import { TextBlock } from './TextBlock'
import { HtmlBlock } from './HtmlBlock'
import { FAQBlock } from './FAQBlock'
import { StatsBlock } from './StatsBlock'
import { TeamBlock } from './TeamBlock'
import { VideoBlock } from './VideoBlock'
import { FormBlock } from './FormBlock'

// Sync block components (client-rendered)
const syncBlocks: Record<string, React.ComponentType<{ props: Record<string, unknown> }>> = {
  hero: HeroBlock,
  features: FeaturesBlock,
  pricing: PricingBlock,
  cta: CTABlock,
  gallery: GalleryBlock,
  testimonials: TestimonialsBlock,
  contact: ContactBlock,
  text: TextBlock,
  html: HtmlBlock,
  faq: FAQBlock,
  stats: StatsBlock,
  team: TeamBlock,
  video: VideoBlock,
}

// Async block components (Server Components that fetch data from ERP models)
const asyncBlocks: Record<string, React.ComponentType<{ props: Record<string, unknown> }>> = {
  form: FormBlock as unknown as React.ComponentType<{ props: Record<string, unknown> }>,
}

interface BlockRendererProps {
  blockType: string
  props: Record<string, unknown>
}

export async function BlockRenderer({ blockType, props }: BlockRendererProps) {
  // Check async blocks first (Server Components that fetch from ERP)
  const AsyncComponent = asyncBlocks[blockType]
  if (AsyncComponent) {
    // @ts-expect-error — async Server Component
    return <AsyncComponent props={props} />
  }

  // Then check sync blocks
  const SyncComponent = syncBlocks[blockType]
  if (SyncComponent) {
    return <SyncComponent props={props} />
  }

  return null
}
