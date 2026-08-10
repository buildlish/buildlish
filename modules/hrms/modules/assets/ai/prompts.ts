export default [
  { id: 'assets.new_hire_kit',   section: 'Provision', label: 'Set up a new hire',        prompt: 'Employee X starts Monday — what should we provision? Match provisioning rules and tell me what\'s in stock vs. needs procurement.', icon: 'package' },
  { id: 'assets.orphans',        section: 'Cleanup',   label: 'Find orphaned assets',     prompt: 'Which assets are still assigned to people who\'ve left or are on long leave?', icon: 'search' },
  { id: 'assets.refresh_bulk',   section: 'Plan',      label: 'Refresh forecast',         prompt: 'Which assets need refreshing in the next 3 months? Group by category so we can bulk order.', icon: 'refresh-cw' },
  { id: 'assets.pending_reqs',   section: 'Approve',   label: 'Pending asset requests',   prompt: 'Score my pending asset requests — approve, downgrade, or flag for review.', icon: 'inbox' },
]
