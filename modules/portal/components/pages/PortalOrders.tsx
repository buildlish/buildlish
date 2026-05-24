import React from 'react'
import { ShoppingBag } from 'lucide-react'

/**
 * Placeholder for a real "my orders" view. In a production portal this
 * would call `/api/v1/invoices?customerId=:me` and render a list view
 * with a customer-scoped ListView override.
 *
 * Left intentionally hollow so the demo doesn't pretend to ship a real
 * storefront — its purpose is to prove the persona system mounts a
 * different shell, not to be the storefront itself.
 */
export const PortalOrders: React.FC = () => {
  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-xl font-semibold mb-1">My orders</h2>
      <p className="text-sm text-muted-foreground mb-6">
        A real portal would render the customer's orders here. This placeholder is
        only here to demonstrate the shell's navigation.
      </p>

      <div className="rounded-lg border border-dashed border-emerald-200/60 dark:border-emerald-900/40 p-10 flex flex-col items-center justify-center text-center text-muted-foreground">
        <ShoppingBag className="h-8 w-8 mb-3 text-emerald-600/70" />
        <div className="text-sm">No orders yet.</div>
        <div className="text-xs mt-1">Wire this up to the invoices API to make it real.</div>
      </div>
    </div>
  )
}
