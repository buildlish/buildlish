import type { MenuDefinition } from '@buildlish/core'

/**
 * UTM module menu — surfaces the attribution catalog inside whichever
 * app (sales, marketing, crm) the host module's manifest pins via
 * `menus_app`. Each leaf carries a real `view_type` so the dead-leaf
 * filter passes them through.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'utm.menu.attribution',
    code: 'utm_attribution',
    icon: 'megaphone',
    sequence: 200,
    children: [
      { name: 'utm.menu.campaigns_board', code: 'utm_campaigns_board', model: 'UtmCampaign', view_id: 'utmcampaign.kanban',  view_type: 'kanban', icon: 'columns',   sequence: 10 },
      { name: 'utm.menu.campaigns',       code: 'utm_campaigns',       model: 'UtmCampaign', view_type: 'list',                                    icon: 'sparkles',  sequence: 12 },
      { name: 'utm.menu.sources',         code: 'utm_sources',         model: 'UtmSource',   view_type: 'list',                                    icon: 'globe',     sequence: 20 },
      { name: 'utm.menu.sources_board',   code: 'utm_sources_board',   model: 'UtmSource',   view_id: 'utmsource.kanban',    view_type: 'kanban', icon: 'router',    sequence: 22 },
      { name: 'utm.menu.mediums',         code: 'utm_mediums',         model: 'UtmMedium',   view_type: 'list',                                    icon: 'antenna',   sequence: 30 },
      { name: 'utm.menu.content',         code: 'utm_content',         model: 'UtmContent',  view_type: 'list',                                    icon: 'image',     sequence: 40 },
      { name: 'utm.menu.content_board',   code: 'utm_content_board',   model: 'UtmContent',  view_id: 'utmcontent.kanban',   view_type: 'kanban', icon: 'columns',   sequence: 42 },
      { name: 'utm.menu.terms',           code: 'utm_terms',           model: 'UtmTerm',     view_type: 'list',                                    icon: 'hash',      sequence: 50 },
    ],
  },
]
