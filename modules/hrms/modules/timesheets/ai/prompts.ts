export default [
  { id: 'timesheets.fill_this_week',  section: 'Log',     label: 'Fill in my week',        prompt: 'Draft my timesheet for this week based on my recent pattern and approved leave. I\'ll review before submitting.', icon: 'calendar-check' },
  { id: 'timesheets.check_week',      section: 'Review',  label: 'Check my draft',         prompt: 'Scan my current-week timesheet for missing days, over-hours, or anything that looks odd.', icon: 'search' },
  { id: 'timesheets.categorize',      section: 'Log',     label: 'Categorise this entry',  prompt: 'Where should this description go: "Fixed the invoice-total rounding bug for Acme"? Suggest project + task.', icon: 'tag' },
  { id: 'timesheets.team_variance',   section: 'Manage',  label: 'How\'s my team pacing?', prompt: 'Which of my team\'s timesheets look incomplete, over-hours, or below billable target this week?', icon: 'bar-chart' },
]
