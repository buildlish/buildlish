/**
 * Standard UTM mediums seeded out-of-the-box.
 */
export default {
  model: 'ops_utm_mediums',
  noupdate: false,
  records: [
    { xmlid: 'utm.med_cpc',         code: 'cpc',         name: 'CPC (cost per click)',      mediumKind: 'paid_per_click',      channelGroup: 'paid_search',    isPaid: true, aliases: ['ppc','paidsearch','adwords'], icon: 'mouse-pointer-2', color: '#F59E0B' },
    { xmlid: 'utm.med_cpm',         code: 'cpm',         name: 'CPM (cost per impression)', mediumKind: 'paid_per_impression', channelGroup: 'display',        isPaid: true, icon: 'monitor',              color: '#F97316' },
    { xmlid: 'utm.med_cpa',         code: 'cpa',         name: 'CPA (cost per action)',     mediumKind: 'paid_per_conversion', channelGroup: 'affiliate',      isPaid: true, icon: 'target',               color: '#EF4444' },
    { xmlid: 'utm.med_organic',     code: 'organic',     name: 'Organic',                   mediumKind: 'organic',             channelGroup: 'organic_search', icon: 'leaf',                 color: '#22C55E' },
    { xmlid: 'utm.med_email',       code: 'email',       name: 'Email',                     mediumKind: 'email',               channelGroup: 'email',          icon: 'mail',                 color: '#0EA5E9' },
    { xmlid: 'utm.med_social',      code: 'social',      name: 'Social',                    mediumKind: 'social',              channelGroup: 'organic_social', icon: 'share-2',              color: '#A855F7' },
    { xmlid: 'utm.med_paid_social', code: 'paid_social', name: 'Paid social',               mediumKind: 'paid_per_click',      channelGroup: 'paid_social',    isPaid: true, icon: 'megaphone',            color: '#EC4899' },
    { xmlid: 'utm.med_referral',    code: 'referral',    name: 'Referral',                  mediumKind: 'referral',            channelGroup: 'referral',       icon: 'arrow-right-circle',   color: '#10B981' },
    { xmlid: 'utm.med_display',     code: 'display',     name: 'Display banner',            mediumKind: 'display_banner',      channelGroup: 'display',        isPaid: true, icon: 'image',                color: '#F97316' },
    { xmlid: 'utm.med_video',       code: 'video',       name: 'Video',                     mediumKind: 'video_ad',            channelGroup: 'video',          isPaid: true, icon: 'video',                color: '#DC2626' },
    { xmlid: 'utm.med_affiliate',   code: 'affiliate',   name: 'Affiliate',                 mediumKind: 'affiliate',           channelGroup: 'affiliate',      isPaid: true, icon: 'handshake',            color: '#06B6D4' },
    { xmlid: 'utm.med_sms',         code: 'sms',         name: 'SMS / Push',                mediumKind: 'sms_push',            channelGroup: 'direct',         icon: 'message-square',       color: '#A855F7' },
    { xmlid: 'utm.med_qr',          code: 'qr',          name: 'QR offline',                mediumKind: 'qr_offline',          channelGroup: 'offline',        icon: 'qr-code',              color: '#0F172A' },
    { xmlid: 'utm.med_podcast',     code: 'podcast',     name: 'Podcast',                   mediumKind: 'podcast',             channelGroup: 'offline',        icon: 'mic-2',                color: '#7C3AED' },
    { xmlid: 'utm.med_print',       code: 'print',       name: 'Print',                     mediumKind: 'print',               channelGroup: 'offline',        icon: 'printer',              color: '#1F2937' },
  ],
}
