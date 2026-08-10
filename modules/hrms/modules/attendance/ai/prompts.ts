/**
 * Starter prompts surfaced in AssistantPanel for the attendance module.
 * Shown as "Try…" cards in the empty state; each seeds a chat that
 * dispatches to the appropriate attendance skill.
 */
export default [
  {
    id: 'attendance.schedule_next_week',
    section: 'Schedule',
    label: 'Schedule next week',
    prompt: 'Auto-schedule shifts for next week — respect labour law + fairness, and show me anywhere I\'m short.',
    icon: 'calendar-days',
  },
  {
    id: 'attendance.detect_shortfalls',
    section: 'Schedule',
    label: 'Where am I short?',
    prompt: 'Scan the next 14 days across my branches and tell me every slot where I don\'t have enough coverage.',
    icon: 'alert-triangle',
  },
  {
    id: 'attendance.swap_help',
    section: 'Swaps',
    label: 'Find a swap partner',
    prompt: 'I have an open shift swap request — who\'s the best cover candidate?',
    icon: 'shuffle',
  },
  {
    id: 'attendance.last_week_review',
    section: 'Review',
    label: 'How did last week go?',
    prompt: 'Summarise last week\'s attendance for my branch — no-shows, lateness, overtime, top offenders.',
    icon: 'bar-chart',
  },
  {
    id: 'attendance.absence_risk',
    section: 'Predict',
    label: 'Who might no-show tomorrow?',
    prompt: 'Which of tomorrow\'s scheduled employees are high absence-risk? Pre-line backups where risk is above 50%.',
    icon: 'sparkles',
  },
]
