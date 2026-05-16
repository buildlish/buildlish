/**
 * Seed data — default contact categories every business starts with.
 * `noupdate: false` means edits in the DB are preserved AND new entries
 * here get added on module upgrade.
 */
export default {
  model: 'contact_categories',
  noupdate: false,
  records: [
    { xmlid: 'contacts.cat_customer',  name: 'Customer',  code: 'CUSTOMER',  color: '#22c55e', icon: 'user-check', sequence: 10 },
    { xmlid: 'contacts.cat_vendor',    name: 'Vendor',    code: 'VENDOR',    color: '#3b82f6', icon: 'truck',      sequence: 20 },
    { xmlid: 'contacts.cat_lead',      name: 'Lead',      code: 'LEAD',      color: '#eab308', icon: 'user-plus',  sequence: 30 },
    { xmlid: 'contacts.cat_partner',   name: 'Partner',   code: 'PARTNER',   color: '#a855f7', icon: 'handshake',  sequence: 40 },
    { xmlid: 'contacts.cat_prospect',  name: 'Prospect',  code: 'PROSPECT',  color: '#f97316', icon: 'sparkles',   sequence: 50 },
  ],
}
