interface VideoProps {
  props: Record<string, unknown>
}

export function VideoBlock({ props }: VideoProps) {
  const title = (props.title as string) || ''
  const videoUrl = (props.videoUrl as string) || ''
  const caption = (props.caption as string) || ''

  // Convert YouTube URLs to embed format
  const getEmbedUrl = (url: string): string => {
    const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/)
    if (youtubeMatch) return `https://www.youtube.com/embed/${youtubeMatch[1]}`
    const vimeoMatch = url.match(/vimeo\.com\/(\d+)/)
    if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`
    return url
  }

  return (
    <section className="px-6 py-20">
      <div className="mx-auto max-w-4xl">
        {title && <h2 className="mb-8 text-center text-3xl font-bold text-gray-900">{title}</h2>}
        <div className="aspect-video overflow-hidden rounded-xl bg-gray-100">
          {videoUrl ? (
            <iframe
              src={getEmbedUrl(videoUrl)}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-400">
              No video URL provided
            </div>
          )}
        </div>
        {caption && <p className="mt-4 text-center text-sm text-gray-500">{caption}</p>}
      </div>
    </section>
  )
}
