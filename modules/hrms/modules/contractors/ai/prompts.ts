export default [
  { id: 'contractors.risk_review',   section: 'Compliance', label: 'Misclassification risk review', prompt: 'Score my active contractors for misclassification risk (IR35 / 1099). Show me who to worry about.', icon: 'shield' },
  { id: 'contractors.burn_report',   section: 'Budget',     label: 'Contractor burn report',        prompt: 'For every active SOW, forecast final cost vs budget and flag overrun risk.', icon: 'trending-up' },
  { id: 'contractors.invoice_check', section: 'AP',         label: 'Suspect invoices',              prompt: 'Scan the last 60 days of contractor invoices for duplicates, rate mismatches, or budget breaches.', icon: 'alert-triangle' },
  { id: 'contractors.timesheet_ok',  section: 'AP',         label: 'Approve this week\'s timesheets', prompt: 'For contractor timesheets awaiting my approval, tell me which ones look normal vs anomalous.', icon: 'check-square' },
]
