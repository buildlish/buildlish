export default [
  { id: 'analytics.company_health',    section: 'Insights',    label: 'How is the company doing?',    prompt: 'Give me a company-health readout: headcount, attrition, engagement, cost — narrate what changed and why.', icon: 'activity' },
  { id: 'analytics.attrition_narrate', section: 'Insights',    label: 'Why is attrition changing?',   prompt: 'Attrition changed this quarter — narrate the drivers and propose interventions.', icon: 'trending-down' },
  { id: 'analytics.anomaly_scan',      section: 'Predict',     label: 'Anything anomalous today?',    prompt: 'Scan all HR KPIs for anomalies vs the trailing baseline; surface anything worth attention.', icon: 'alert-triangle' },
  { id: 'analytics.headcount_var',     section: 'Plan',        label: 'Headcount plan variance',       prompt: 'Which departments are over or under their headcount plan for this quarter? Flag the biggest gaps.', icon: 'users' },
]
