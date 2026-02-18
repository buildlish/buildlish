interface GalleryImage {
  url: string
  alt?: string
  caption?: string
}

interface GalleryProps {
  props: Record<string, unknown>
}

export function GalleryBlock({ props }: GalleryProps) {
  const title = (props.title as string) || ''
  const columns = (props.columns as number) || 3
  const images = (props.images as GalleryImage[]) || []

  const gridClass = columns === 2 ? 'md:grid-cols-2' : columns === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'

  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-7xl">
        {title && <h2 className="mb-12 text-center text-3xl font-bold text-gray-900">{title}</h2>}
        <div className={`grid gap-4 ${gridClass}`}>
          {images.map((image, index) => (
            <div key={index} className="group relative overflow-hidden rounded-xl">
              <img
                src={image.url}
                alt={image.alt || ''}
                className="aspect-square w-full object-cover transition-transform group-hover:scale-105"
              />
              {image.caption && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4">
                  <p className="text-sm text-white">{image.caption}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
