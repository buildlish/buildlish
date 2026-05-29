import React from 'react'
import type { LayoutConfig } from '@/stores/layout'

/**
 * Mirror the layout config into CSS custom properties on `<html>`.
 * Stylesheets read these (--header-height, --sidebar-width-default,
 * --page-padding-x, --page-padding-x-md), so the whole shell reflows
 * when layout settings change without per-component re-styling.
 */
export function useLayoutCssVars(config: LayoutConfig): void {
  React.useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--header-height', config.header.height)
    root.style.setProperty('--sidebar-width-default', config.sidebar.width)
    root.style.setProperty('--page-padding-x', config.content.padding)
    root.style.setProperty(
      '--page-padding-x-md',
      config.content.fullWidth
        ? config.content.padding
        : `calc(${config.content.padding} + 0.5rem)`,
    )
  }, [
    config.header.height,
    config.sidebar.width,
    config.content.padding,
    config.content.fullWidth,
  ])
}
