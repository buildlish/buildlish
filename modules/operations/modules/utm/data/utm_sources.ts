/**
 * Standard UTM sources seeded out-of-the-box so reports start working
 * immediately. Tenants extend with their own.
 */
export default {
  model: 'ops_utm_sources',
  noupdate: false,
  records: [
    // Search
    { xmlid: 'utm.src_google',     code: 'google',     name: 'Google',     sourceKind: 'search_engine', channelGroup: 'organic_search', domain: 'google.com',     iconName: 'search', color: '#4285F4', isPaidChannel: true, costApiProvider: 'google_ads' },
    { xmlid: 'utm.src_bing',       code: 'bing',       name: 'Bing',       sourceKind: 'search_engine', channelGroup: 'organic_search', domain: 'bing.com',       iconName: 'search', color: '#008373', isPaidChannel: true, costApiProvider: 'microsoft_ads' },
    { xmlid: 'utm.src_yahoo',      code: 'yahoo',      name: 'Yahoo',      sourceKind: 'search_engine', channelGroup: 'organic_search', domain: 'yahoo.com',      iconName: 'search', color: '#6001D2' },
    { xmlid: 'utm.src_yandex',     code: 'yandex',     name: 'Yandex',     sourceKind: 'search_engine', channelGroup: 'organic_search', domain: 'yandex.com',     iconName: 'search', color: '#FFCC00' },
    { xmlid: 'utm.src_duckduckgo', code: 'duckduckgo', name: 'DuckDuckGo', sourceKind: 'search_engine', channelGroup: 'organic_search', domain: 'duckduckgo.com', iconName: 'search', color: '#DE5833' },

    // Social
    { xmlid: 'utm.src_facebook',  code: 'facebook',  name: 'Facebook',    sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'facebook.com',  iconName: 'facebook',  color: '#1877F2', isPaidChannel: true, costApiProvider: 'meta_ads' },
    { xmlid: 'utm.src_instagram', code: 'instagram', name: 'Instagram',   sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'instagram.com', iconName: 'instagram', color: '#E4405F', isPaidChannel: true, costApiProvider: 'meta_ads' },
    { xmlid: 'utm.src_x',         code: 'x',         name: 'X (Twitter)', sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'x.com',         iconName: 'twitter',   color: '#000000', aliases: ['twitter','t.co'] },
    { xmlid: 'utm.src_linkedin',  code: 'linkedin',  name: 'LinkedIn',    sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'linkedin.com',  iconName: 'linkedin',  color: '#0A66C2', isPaidChannel: true, costApiProvider: 'linkedin_ads' },
    { xmlid: 'utm.src_tiktok',    code: 'tiktok',    name: 'TikTok',      sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'tiktok.com',    iconName: 'music-2',   color: '#000000', isPaidChannel: true, costApiProvider: 'tiktok_ads' },
    { xmlid: 'utm.src_snapchat',  code: 'snapchat',  name: 'Snapchat',    sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'snapchat.com',  iconName: 'ghost',     color: '#FFFC00', isPaidChannel: true, costApiProvider: 'snap_ads' },
    { xmlid: 'utm.src_youtube',   code: 'youtube',   name: 'YouTube',     sourceKind: 'video',          channelGroup: 'video',          domain: 'youtube.com',   iconName: 'youtube',   color: '#FF0000', isPaidChannel: true, costApiProvider: 'google_ads' },
    { xmlid: 'utm.src_pinterest', code: 'pinterest', name: 'Pinterest',   sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'pinterest.com', iconName: 'pin',       color: '#E60023' },
    { xmlid: 'utm.src_reddit',    code: 'reddit',    name: 'Reddit',      sourceKind: 'social_network', channelGroup: 'organic_social', domain: 'reddit.com',    iconName: 'message-circle', color: '#FF4500' },

    // Email
    { xmlid: 'utm.src_newsletter', code: 'newsletter', name: 'Newsletter', sourceKind: 'email_provider', channelGroup: 'email', iconName: 'mail', color: '#0EA5E9' },
    { xmlid: 'utm.src_mailchimp',  code: 'mailchimp',  name: 'Mailchimp',  sourceKind: 'email_provider', channelGroup: 'email', iconName: 'mail', color: '#FFE01B' },
    { xmlid: 'utm.src_hubspot',    code: 'hubspot',    name: 'HubSpot',    sourceKind: 'email_provider', channelGroup: 'email', iconName: 'mail', color: '#FF7A59' },

    // Direct / messaging
    { xmlid: 'utm.src_direct',   code: 'direct',   name: 'Direct',   sourceKind: 'direct',         channelGroup: 'direct',         iconName: 'arrow-right',       color: '#64748B' },
    { xmlid: 'utm.src_whatsapp', code: 'whatsapp', name: 'WhatsApp', sourceKind: 'social_network', channelGroup: 'organic_social', iconName: 'message-circle',    color: '#25D366' },
    { xmlid: 'utm.src_telegram', code: 'telegram', name: 'Telegram', sourceKind: 'social_network', channelGroup: 'organic_social', iconName: 'send',              color: '#26A5E4' },
    { xmlid: 'utm.src_sms',      code: 'sms',      name: 'SMS',      sourceKind: 'sms',            channelGroup: 'direct',         iconName: 'message-square',    color: '#A855F7' },

    // Offline
    { xmlid: 'utm.src_qr',       code: 'qr',       name: 'QR Code',  sourceKind: 'qr_code',       channelGroup: 'offline',  iconName: 'qr-code',  color: '#0F172A' },
    { xmlid: 'utm.src_event',    code: 'event',    name: 'Event',    sourceKind: 'offline',       channelGroup: 'offline',  iconName: 'calendar', color: '#9333EA' },
    { xmlid: 'utm.src_print',    code: 'print',    name: 'Print',    sourceKind: 'offline',       channelGroup: 'offline',  iconName: 'printer',  color: '#1F2937' },
    { xmlid: 'utm.src_referral', code: 'referral', name: 'Referral', sourceKind: 'referrer_site', channelGroup: 'referral', iconName: 'share',    color: '#10B981' },

    // App stores
    { xmlid: 'utm.src_app_store',  code: 'app_store',  name: 'App Store',  sourceKind: 'app_store', channelGroup: 'other', iconName: 'apple', color: '#000000' },
    { xmlid: 'utm.src_play_store', code: 'play_store', name: 'Play Store', sourceKind: 'app_store', channelGroup: 'other', iconName: 'play',  color: '#3DDC84' },
  ],
}
