# Portal

Demo customer-facing portal that exercises the personas system end-to-end:

1. Ships a React shell at [`shells/PortalShell.tsx`](shells/PortalShell.tsx).
2. The shell is auto-discovered by `modules/web/core/bootstrap.ts` and registered in
   `PersonaShellRegistry` under code `portal`.
3. The module's `seed()` (in [`index.ts`](index.ts)) creates one demo persona on first
   install: code `customer`, `shellCode='portal'`, `matchRules=[['user.type','=','customer']]`.

## Test plan

After installing this module on a fresh tenant:

1. Confirm the seed ran — open Audiences → Personas in the admin and verify a row named
   **Customer** exists with shellCode `portal`.
2. Open Users in the admin, edit any user, set `type` to `customer`, save.
3. Log out, log back in as that user.
4. Instead of the admin shell you should see the green **Portal** header strip.
   The badge at the top reads `persona customer → shell portal`.
5. The "My profile" tab shows the raw user payload, including the `personaCode` and
   `personaShellCode` injected by the JWT.

## How to delete the demo persona

`DELETE FROM personas WHERE code = 'customer' AND metadata->>'seededBy' = '@buildlish/module-portal';`

The seed never re-runs once any persona for `shellCode='portal'` exists, so a manual
delete is permanent.

## How to add another portal shell

Drop a file at `modules/<your-module>/shells/<Code>Shell.tsx`:

```tsx
export const shellCode = 'dealer'
export const label = 'Dealer storefront'
export default function DealerShell() { return <div>…</div> }
```

Then create a persona row pointing at `shellCode: 'dealer'`. That's it — no core
changes, no bootstrap edits.
