# Buildlish Storefront — Next.js reference

Cloneable Next.js 15 storefront talking to the Buildlish gateway at `/store/*`.

```bash
# Run alongside the gateway (port 3000)
cd apps/storefront-next
pnpm install
NEXT_PUBLIC_BUILDLISH_API=http://localhost:3000 \
NEXT_PUBLIC_CHANNEL=online_main \
pnpm dev
# → http://localhost:3001
```

## Pages

- `/` — home (featured products)
- `/products` — catalog
- `/products/[slug]` — PDP
- `/cart` — cart review
- `/cart/checkout` — address + payment
- `/success` — post-checkout confirmation
- `/account` — customer self-serve (login required)

## Customising

Fork this app. The API surface is stable under `/store/*` — upstream additions to the storefront API are additive.

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_BUILDLISH_API` | Gateway URL (with no trailing slash) |
| `NEXT_PUBLIC_CHANNEL` | Sales-channel code to anchor every request |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | For client-side Stripe.js (if using Stripe) |
