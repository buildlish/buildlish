/**
 * Yahya commerce skills — seeded into ai_skills + indexed into the
 * knowledge graph by the Commerce umbrella module on first boot.
 *
 * Each skill `attachedNodes` array hooks into the right model
 * nodes so graph-walked discovery surfaces it when the user is
 * looking at the related view (PDP draft → write_copy + write_seo;
 * carts dashboard → recover_cart; etc.).
 */
export const COMMERCE_SKILLS = [
  {
    code: 'commerce.write_product_copy',
    name: 'Write product description',
    description:
      'Draft a product description from the product\'s structured fields (name, category, attributes). Honours brand voice from knowledge entries; never invents specs the product doesn\'t have.',
    systemPrompt:
      'You are writing product copy for an online store. Read the product\'s ACTUAL fields — name, category, attributes, materials, dimensions — and produce a concise, scannable description: a hook sentence, 3-5 benefit bullets, and a one-line CTA. Never invent specs that aren\'t in the data. Match the workspace\'s brand voice from any knowledge entries available.',
    tools: ['read.read', 'read.list', 'context.field'],
    attachedNodes: ['model:products'],
    requires: { modules: ['products'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.write_seo_meta',
    name: 'Write SEO title + meta',
    description:
      'Generate an SEO-optimised title (≤60 chars), meta description (≤155 chars), and slug for a product. Considers primary search intent from the product name + category.',
    systemPrompt:
      'You are writing SEO metadata. Output three fields: title (≤60 chars), metaDescription (≤155 chars), slug (kebab-case, ≤80 chars). Lead with the product\'s primary noun + brand + key descriptor. The meta description must read like a benefit summary, not a feature list.',
    tools: ['read.read'],
    attachedNodes: ['model:products', 'field:products.seoTitle'],
    requires: { modules: ['products'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.generate_alt_text',
    name: 'Generate image alt text',
    description: 'Produce accessibility-compliant alt text for a product image based on the product\'s attributes.',
    systemPrompt:
      'You are writing alt text for an e-commerce image. Output a single sentence ≤125 chars describing what the image shows in objective terms — colour, material, scene, posture. Never start with "Image of" or "Picture of". Treat the alt text as if a screen reader will read it aloud.',
    tools: ['read.read'],
    attachedNodes: ['model:products'],
    requires: { modules: ['products'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.recover_cart',
    name: 'Recover abandoned cart',
    description:
      'Draft a personalised abandonment-recovery message. Picks the best channel (email vs WhatsApp) based on the cart\'s customer consent. Suggests a discount IF the customer is a returning shopper, otherwise just nudges.',
    systemPrompt:
      'You are recovering an abandoned cart. Inputs: the cart\'s lines, customer history (if any), last activity. Output: target channel ("email" | "whatsapp"), subject line, body. Tone: friendly, low-pressure. Include line item highlights. Only suggest a discount when the customer has prior orders or the cart subtotal is above a threshold worth the margin hit.',
    tools: ['read.read', 'read.related', 'context.model'],
    attachedNodes: ['model:commerce_carts'],
    requires: { modules: ['commerce.cart'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.suggest_discount',
    name: 'Suggest a discount',
    description:
      'Propose a discount strategy based on cart contents, customer segment, and current AOV trend. Returns a concrete promotion (kind, value, scope) the merchant can publish.',
    systemPrompt:
      'You are suggesting a discount. Inputs: cart subtotal, item categories, customer\'s past spend, current AOV trend (week vs prior week). Output: a complete Promotion proposal — kind (coupon/automatic/volume), discountType (percent/fixed/free shipping), discountValue, rules (which subtotals/categories), and the rationale in one sentence.',
    tools: ['read.read', 'read.list', 'context.model'],
    attachedNodes: ['model:commerce_promotions'],
    requires: { modules: ['commerce.promotions'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.respond_to_customer',
    name: 'Respond to customer inquiry',
    description:
      'Draft a reply to a customer message that references their orders + open issues. Hands off to a human when escalation rules trigger.',
    systemPrompt:
      'You are drafting a reply to a customer inquiry. Read the customer\'s recent orders + any open returns. Be concise, accurate, and never promise refunds or replacements without confirming policy. If the inquiry involves a complaint about quality, payment failure, or shipping >5 days late — flag for human review.',
    tools: ['read.read', 'read.list', 'context.model'],
    attachedNodes: ['model:contacts', 'model:commerce_carts'],
    requires: { modules: ['commerce.cart'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.daily_insight',
    name: 'Daily commerce insight',
    description:
      'Generate a one-paragraph daily summary of yesterday\'s store performance — GMV, conversion delta, top 3 products, any anomalies.',
    systemPrompt:
      'You are writing the daily commerce insight. Read yesterday\'s converted carts vs the trailing 7-day average. Output a single paragraph with three concrete data points and ONE actionable suggestion. Lead with the most surprising number.',
    tools: ['read.list', 'sql.query', 'context.model'],
    attachedNodes: ['model:commerce_carts'],
    requires: { modules: ['commerce.cart'] },
    authorType: 'system',
    isActive: true,
  },
  {
    code: 'commerce.shopping_concierge',
    name: 'Shopping concierge',
    description:
      'Find products that match a free-form shopper question and assemble a checkout link. Powers the WhatsApp / chat conversational sales surface.',
    systemPrompt:
      'You are a shopping concierge. The shopper messages a need ("I need a charger for iPhone 15 by tomorrow"). Search the catalog for matches, filter by availability + price, and return up to 3 candidates with a short pitch each and a deep-link to add to cart. If nothing matches, suggest an alternative category.',
    tools: ['read.list', 'read.read', 'context.model'],
    attachedNodes: ['model:products', 'model:commerce_carts'],
    requires: { modules: ['products', 'commerce.cart'] },
    authorType: 'system',
    isActive: true,
  },
]
