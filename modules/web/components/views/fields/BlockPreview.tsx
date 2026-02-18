import React from 'react'
import { Mail, Phone, MapPin, Play, ChevronDown, Star, Check } from 'lucide-react'

interface BlockPreviewProps {
  blockType: string
  props: Record<string, any>
}

/**
 * Renders a scaled-down visual preview of a block as it would appear on the public site.
 * Used inside the page builder canvas for a Webflow-like live preview experience.
 */
export const BlockPreview: React.FC<BlockPreviewProps> = ({ blockType, props }) => {
  switch (blockType) {
    case 'hero':
      return <HeroPreview {...props} />
    case 'features':
      return <FeaturesPreview {...props} />
    case 'cta':
      return <CTAPreview {...props} />
    case 'contact':
      return <ContactPreview {...props} />
    case 'text':
      return <TextPreview {...props} />
    case 'faq':
      return <FAQPreview {...props} />
    case 'gallery':
      return <GalleryPreview {...props} />
    case 'pricing':
      return <PricingPreview {...props} />
    case 'testimonials':
      return <TestimonialsPreview {...props} />
    case 'stats':
      return <StatsPreview {...props} />
    case 'team':
      return <TeamPreview {...props} />
    case 'video':
      return <VideoPreview {...props} />
    case 'html':
      return <HtmlPreview {...props} />
    default:
      return <GenericPreview blockType={blockType} {...props} />
  }
}

// ─── Hero ───────────────────────────────────────────────────────
function HeroPreview({ headline, subtitle, buttonText, backgroundImage, alignment }: any) {
  const align = alignment === 'left' ? 'text-left' : alignment === 'right' ? 'text-right' : 'text-center'
  return (
    <div
      className={`relative px-8 py-12 ${align} ${backgroundImage ? 'text-white' : 'text-gray-900'}`}
      style={backgroundImage ? {
        backgroundImage: `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url(${backgroundImage})`,
        backgroundSize: 'cover', backgroundPosition: 'center'
      } : { background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
    >
      <h2 className="text-2xl font-bold text-white mb-2">{headline || 'Your Headline Here'}</h2>
      <p className="text-sm text-white/80 mb-4 max-w-md mx-auto">{subtitle || 'Your subtitle goes here'}</p>
      {buttonText && (
        <span className="inline-block px-4 py-1.5 bg-white text-gray-900 rounded-md text-xs font-semibold">
          {buttonText}
        </span>
      )}
    </div>
  )
}

// ─── Features ───────────────────────────────────────────────────
function FeaturesPreview({ title, subtitle, features, columns }: any) {
  const items = Array.isArray(features) ? features.slice(0, 4) : []
  const cols = columns === 2 ? 'grid-cols-2' : columns === 4 ? 'grid-cols-4' : 'grid-cols-3'
  return (
    <div className="px-6 py-8 bg-white">
      <div className="text-center mb-4">
        <h3 className="text-lg font-bold text-gray-900">{title || 'Features'}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      </div>
      <div className={`grid ${cols} gap-3`}>
        {items.map((f: any, i: number) => (
          <div key={i} className="text-center p-3 rounded-lg bg-gray-50">
            <div className="h-8 w-8 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-2">
              <Star className="h-4 w-4" />
            </div>
            <p className="text-xs font-semibold text-gray-900">{f.title || `Feature ${i + 1}`}</p>
            <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{f.description || ''}</p>
          </div>
        ))}
        {items.length === 0 && (
          <>
            {[1, 2, 3].map((i) => (
              <div key={i} className="text-center p-3 rounded-lg bg-gray-50">
                <div className="h-8 w-8 rounded-md bg-gray-200 mx-auto mb-2" />
                <div className="h-3 bg-gray-200 rounded w-16 mx-auto mb-1" />
                <div className="h-2 bg-gray-100 rounded w-20 mx-auto" />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

// ─── CTA ────────────────────────────────────────────────────────
function CTAPreview({ headline, subtitle, buttonText, style }: any) {
  if (style === 'split') {
    return (
      <div className="px-6 py-8 bg-blue-600 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white">{headline || 'Ready to start?'}</h3>
          <p className="text-xs text-blue-100 mt-0.5">{subtitle || ''}</p>
        </div>
        <span className="px-3 py-1.5 bg-white text-blue-600 rounded-md text-xs font-semibold whitespace-nowrap">
          {buttonText || 'Get Started'}
        </span>
      </div>
    )
  }
  return (
    <div className="px-6 py-10 bg-blue-600 text-center">
      <h3 className="text-lg font-bold text-white">{headline || 'Ready to start?'}</h3>
      <p className="text-xs text-blue-100 mt-1 mb-3">{subtitle || ''}</p>
      <span className="inline-block px-4 py-1.5 bg-white text-blue-600 rounded-md text-xs font-semibold">
        {buttonText || 'Get Started'}
      </span>
    </div>
  )
}

// ─── Contact ────────────────────────────────────────────────────
function ContactPreview({ title, subtitle, email, phone, address, showForm }: any) {
  return (
    <div className="px-6 py-8 bg-white">
      <div className="text-center mb-4">
        <h3 className="text-lg font-bold text-gray-900">{title || 'Contact Us'}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      </div>
      <div className={`grid ${showForm ? 'grid-cols-2' : 'grid-cols-1'} gap-4`}>
        <div className="space-y-2">
          {email && (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <Mail className="h-3 w-3 text-blue-500" /> {email}
            </div>
          )}
          {phone && (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <Phone className="h-3 w-3 text-blue-500" /> {phone}
            </div>
          )}
          {address && (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <MapPin className="h-3 w-3 text-blue-500" /> {address}
            </div>
          )}
        </div>
        {showForm && (
          <div className="space-y-1.5">
            <div className="h-6 rounded border bg-gray-50" />
            <div className="h-6 rounded border bg-gray-50" />
            <div className="h-10 rounded border bg-gray-50" />
            <div className="h-6 w-16 rounded bg-blue-600" />
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Text ───────────────────────────────────────────────────────
function TextPreview({ content, maxWidth }: any) {
  const text = (content || '<p>Enter your content here...</p>').replace(/<[^>]+>/g, '')
  return (
    <div className="px-8 py-6 bg-white" style={{ maxWidth: maxWidth || '100%' }}>
      <p className="text-xs text-gray-700 leading-relaxed line-clamp-4">{text}</p>
    </div>
  )
}

// ─── FAQ ────────────────────────────────────────────────────────
function FAQPreview({ title, items }: any) {
  const faqItems = Array.isArray(items) ? items.slice(0, 3) : []
  return (
    <div className="px-6 py-8 bg-white">
      <h3 className="text-lg font-bold text-gray-900 text-center mb-4">{title || 'FAQ'}</h3>
      <div className="space-y-1.5 max-w-sm mx-auto">
        {faqItems.map((item: any, i: number) => (
          <div key={i} className="border rounded-lg px-3 py-2 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-900">{item.question || `Question ${i + 1}`}</span>
            <ChevronDown className="h-3 w-3 text-gray-400" />
          </div>
        ))}
        {faqItems.length === 0 && (
          <>
            {[1, 2, 3].map((i) => (
              <div key={i} className="border rounded-lg px-3 py-2 flex items-center justify-between">
                <div className="h-3 bg-gray-200 rounded w-32" />
                <ChevronDown className="h-3 w-3 text-gray-400" />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Gallery ────────────────────────────────────────────────────
function GalleryPreview({ title, columns, images }: any) {
  const cols = columns === 2 ? 'grid-cols-2' : columns === 4 ? 'grid-cols-4' : 'grid-cols-3'
  const items = Array.isArray(images) ? images.slice(0, 6) : []
  return (
    <div className="px-6 py-8 bg-white">
      {title && <h3 className="text-lg font-bold text-gray-900 text-center mb-4">{title}</h3>}
      <div className={`grid ${cols} gap-2`}>
        {items.length > 0 ? items.map((img: any, i: number) => (
          <div key={i} className="aspect-square rounded-lg bg-gray-100 overflow-hidden">
            {img.url && <img src={img.url} alt={img.alt || ''} className="w-full h-full object-cover" />}
          </div>
        )) : [1,2,3,4,5,6].slice(0, columns || 3).map((i) => (
          <div key={i} className="aspect-square rounded-lg bg-gray-100 flex items-center justify-center">
            <div className="h-6 w-6 rounded bg-gray-200" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Pricing ────────────────────────────────────────────────────
function PricingPreview({ title, subtitle, plans }: any) {
  const items = Array.isArray(plans) ? plans.slice(0, 3) : []
  return (
    <div className="px-6 py-8 bg-gray-50">
      <div className="text-center mb-4">
        <h3 className="text-lg font-bold text-gray-900">{title || 'Pricing'}</h3>
        {subtitle && <p className="text-xs text-gray-500 mt-1">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.length > 0 ? items.map((plan: any, i: number) => (
          <div key={i} className={`rounded-lg p-3 bg-white ${plan.highlighted ? 'ring-2 ring-blue-500 shadow-sm' : 'border'}`}>
            <p className="text-xs font-semibold text-gray-900">{plan.name}</p>
            <p className="text-lg font-bold text-gray-900 mt-1">{plan.price}</p>
            <p className="text-[10px] text-gray-500">{plan.period}</p>
          </div>
        )) : [1,2,3].map((i) => (
          <div key={i} className={`rounded-lg p-3 ${i === 2 ? 'bg-white ring-2 ring-blue-500' : 'bg-white border'}`}>
            <div className="h-3 bg-gray-200 rounded w-12 mb-2" />
            <div className="h-5 bg-gray-200 rounded w-10 mb-1" />
            <div className="h-2 bg-gray-100 rounded w-8" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Testimonials ───────────────────────────────────────────────
function TestimonialsPreview({ title, testimonials }: any) {
  const items = Array.isArray(testimonials) ? testimonials.slice(0, 3) : []
  return (
    <div className="px-6 py-8 bg-gray-50">
      {title && <h3 className="text-lg font-bold text-gray-900 text-center mb-4">{title}</h3>}
      <div className="grid grid-cols-3 gap-2">
        {items.length > 0 ? items.map((t: any, i: number) => (
          <div key={i} className="bg-white rounded-lg p-3 border">
            <p className="text-[10px] text-gray-600 italic line-clamp-2">"{t.quote}"</p>
            <p className="text-[10px] font-semibold text-gray-900 mt-2">{t.author}</p>
          </div>
        )) : [1,2,3].map((i) => (
          <div key={i} className="bg-white rounded-lg p-3 border">
            <div className="h-6 bg-gray-100 rounded mb-2" />
            <div className="h-3 bg-gray-200 rounded w-16" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Stats ──────────────────────────────────────────────────────
function StatsPreview({ title, stats }: any) {
  const items = Array.isArray(stats) ? stats.slice(0, 4) : []
  return (
    <div className="px-6 py-8 bg-blue-600 text-center">
      {title && <h3 className="text-base font-bold text-white mb-4">{title}</h3>}
      <div className="grid grid-cols-4 gap-2">
        {items.length > 0 ? items.map((s: any, i: number) => (
          <div key={i}>
            <p className="text-xl font-bold text-white">{s.value}</p>
            <p className="text-[10px] text-blue-200">{s.label}</p>
          </div>
        )) : [1,2,3,4].map((i) => (
          <div key={i}>
            <div className="h-5 bg-white/20 rounded w-10 mx-auto mb-1" />
            <div className="h-2 bg-white/10 rounded w-14 mx-auto" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Team ───────────────────────────────────────────────────────
function TeamPreview({ title, members }: any) {
  const items = Array.isArray(members) ? members.slice(0, 4) : []
  return (
    <div className="px-6 py-8 bg-white">
      {title && <h3 className="text-lg font-bold text-gray-900 text-center mb-4">{title}</h3>}
      <div className="grid grid-cols-4 gap-3">
        {items.length > 0 ? items.map((m: any, i: number) => (
          <div key={i} className="text-center">
            <div className="h-12 w-12 rounded-full bg-gray-200 mx-auto mb-1.5 overflow-hidden">
              {m.avatar && <img src={m.avatar} alt="" className="w-full h-full object-cover" />}
            </div>
            <p className="text-xs font-semibold text-gray-900">{m.name}</p>
            <p className="text-[10px] text-blue-600">{m.role}</p>
          </div>
        )) : [1,2,3,4].map((i) => (
          <div key={i} className="text-center">
            <div className="h-12 w-12 rounded-full bg-gray-200 mx-auto mb-1.5" />
            <div className="h-3 bg-gray-200 rounded w-12 mx-auto mb-1" />
            <div className="h-2 bg-gray-100 rounded w-10 mx-auto" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Video ──────────────────────────────────────────────────────
function VideoPreview({ title, videoUrl }: any) {
  return (
    <div className="px-6 py-8 bg-white">
      {title && <h3 className="text-lg font-bold text-gray-900 text-center mb-4">{title}</h3>}
      <div className="aspect-video bg-gray-900 rounded-lg flex items-center justify-center">
        {videoUrl ? (
          <span className="text-xs text-gray-400 truncate px-4">{videoUrl}</span>
        ) : (
          <Play className="h-10 w-10 text-white/30" />
        )}
      </div>
    </div>
  )
}

// ─── HTML ───────────────────────────────────────────────────────
function HtmlPreview({ html }: any) {
  return (
    <div className="px-6 py-4 bg-gray-900 font-mono">
      <p className="text-[10px] text-green-400 line-clamp-3">{html || '<div>Custom HTML</div>'}</p>
    </div>
  )
}

// ─── Generic fallback ───────────────────────────────────────────
function GenericPreview({ blockType }: any) {
  return (
    <div className="px-6 py-8 bg-gray-50 text-center">
      <p className="text-xs text-gray-400 uppercase tracking-wider">{blockType} block</p>
    </div>
  )
}
