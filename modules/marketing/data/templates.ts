export default {
  model: 'marketing_templates',
  noupdate: true,
  records: [
    {
      xmlid: 'template_welcome_email',
      name: 'Welcome Email',
      code: 'welcome_email',
      channel: 'email',
      subject: 'Welcome to {{company_name}}',
      bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>Welcome, {{first_name}}!</h1>
  <p>Thank you for joining {{company_name}}. We're excited to have you on board.</p>
  <p>If you have any questions, feel free to reach out to our support team.</p>
  <p>Best regards,<br/>The {{company_name}} Team</p>
</div>`,
      status: 'active',
      category: 'transactional',
      variables: [
        { name: 'first_name', type: 'string' },
        { name: 'company_name', type: 'string' },
      ],
    },
    {
      xmlid: 'template_newsletter',
      name: 'Newsletter',
      code: 'newsletter',
      channel: 'email',
      subject: '{{newsletter_title}}',
      bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>{{newsletter_title}}</h1>
  <p>Hi {{first_name}},</p>
  <p>{{newsletter_body}}</p>
  <p>Thanks for reading,<br/>The {{company_name}} Team</p>
</div>`,
      status: 'active',
      category: 'marketing',
      variables: [
        { name: 'first_name', type: 'string' },
        { name: 'company_name', type: 'string' },
        { name: 'newsletter_title', type: 'string' },
        { name: 'newsletter_body', type: 'string' },
      ],
    },
    {
      xmlid: 'template_promo_offer',
      name: 'Promotional Offer',
      code: 'promo_offer',
      channel: 'email',
      subject: 'Special Offer: {{offer_title}}',
      bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>{{offer_title}}</h1>
  <p>Hi {{first_name}},</p>
  <p>We have a special offer just for you! {{offer_description}}</p>
  <p>Don't miss out — this offer expires on {{expiry_date}}.</p>
  <p>Best,<br/>The {{company_name}} Team</p>
</div>`,
      status: 'active',
      category: 'marketing',
      variables: [
        { name: 'first_name', type: 'string' },
        { name: 'company_name', type: 'string' },
        { name: 'offer_title', type: 'string' },
        { name: 'offer_description', type: 'string' },
        { name: 'expiry_date', type: 'string' },
      ],
    },
    {
      xmlid: 'template_abandoned_cart',
      name: 'Abandoned Cart',
      code: 'abandoned_cart',
      channel: 'email',
      subject: 'You left something behind!',
      bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>Don't forget your items!</h1>
  <p>Hi {{first_name}},</p>
  <p>It looks like you left some items in your cart. Complete your purchase before they're gone.</p>
  <p>{{cart_summary}}</p>
  <a href="{{cart_url}}" style="display: inline-block; padding: 12px 24px; background-color: #007bff; color: #ffffff; text-decoration: none; border-radius: 4px;">Complete Your Order</a>
  <p>See you soon,<br/>The {{company_name}} Team</p>
</div>`,
      status: 'active',
      category: 'transactional',
      variables: [
        { name: 'first_name', type: 'string' },
        { name: 'company_name', type: 'string' },
        { name: 'cart_summary', type: 'string' },
        { name: 'cart_url', type: 'string' },
      ],
    },
    {
      xmlid: 'template_re_engagement',
      name: 'Re-engagement',
      code: 're_engagement',
      channel: 'email',
      subject: 'We miss you, {{first_name}}!',
      bodyHtml: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>We miss you, {{first_name}}!</h1>
  <p>It's been a while since we last saw you. We'd love to have you back.</p>
  <p>Here's what's new at {{company_name}}:</p>
  <p>{{updates_summary}}</p>
  <a href="{{return_url}}" style="display: inline-block; padding: 12px 24px; background-color: #007bff; color: #ffffff; text-decoration: none; border-radius: 4px;">Come Back and Explore</a>
  <p>Warm regards,<br/>The {{company_name}} Team</p>
</div>`,
      status: 'active',
      category: 'marketing',
      variables: [
        { name: 'first_name', type: 'string' },
        { name: 'company_name', type: 'string' },
        { name: 'updates_summary', type: 'string' },
        { name: 'return_url', type: 'string' },
      ],
    },
  ],
}
