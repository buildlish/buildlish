import React from 'react'

/**
 * EmbedView — sandboxed iframe. Two modes:
 *   1. `definition.url` — single embedded URL (a Looker dashboard, a Maps
 *      iframe, a third-party widget)
 *   2. `definition.urlField` + first row — picks the URL from a record
 */
interface Props { definition: any }

export const EmbedView: React.FC<Props> = ({ definition }) => {
  const url = definition?.url || definition?.data?.[0]?.[definition?.urlField || 'url']
  if (!url) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        Set <code className="font-mono mx-1">definition.url</code> or pass a row with a URL field
      </div>
    )
  }
  return (
    <iframe
      src={url}
      title={definition?.title || 'Embedded content'}
      sandbox={definition?.sandbox || 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation'}
      style={{ width: '100%', height: '100%', border: 0 }}
      allow={definition?.allow}
    />
  )
}
