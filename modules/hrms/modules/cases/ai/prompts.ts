export default [
  { id: 'cases.open_a_case',    section: 'Ask',    label: 'Ask HR a question',       prompt: 'I have a question about my leave balance. Open a case and route it to the right specialist.', icon: 'life-buoy' },
  { id: 'cases.triage_incoming',section: 'Manage', label: 'Triage today\'s new cases',prompt: 'Triage every case opened in the last 24 hours — suggest type, severity, sentiment, and assignee.', icon: 'shield' },
  { id: 'cases.reply_all_open', section: 'Manage', label: 'Draft replies for open cases', prompt: 'For each of my open cases, draft a reply grounded in the knowledge base with citations.', icon: 'message-square' },
  { id: 'cases.escalation_scan',section: 'Predict',label: 'Which cases will breach SLA?',prompt: 'Scan open cases and tell me which are at risk of missing SLA or heating up.', icon: 'alert-triangle' },
]
