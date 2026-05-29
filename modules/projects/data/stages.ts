/**
 * Default kanban stages — tenants customise per team.
 * `isClosed: true` marks terminal columns (drag-here = done).
 */
export default {
  model: 'project_stages',
  noupdate: true,
  records: [
    { xmlid: 'projects.stage_idea',       code: 'idea',       name: 'Idea',       icon: 'lightbulb',     color: '#94a3b8', sequence: 10, isClosed: false, isFold: false, isActive: true, description: 'Just an idea, not yet committed' },
    { xmlid: 'projects.stage_discovery',  code: 'discovery',  name: 'Discovery',  icon: 'search',        color: '#06b6d4', sequence: 20, isClosed: false, isFold: false, isActive: true, description: 'Scoping, requirements, estimates' },
    { xmlid: 'projects.stage_planning',   code: 'planning',   name: 'Planning',   icon: 'map',           color: '#0ea5e9', sequence: 30, isClosed: false, isFold: false, isActive: true, description: 'Roadmap and milestones being shaped' },
    { xmlid: 'projects.stage_in_progress',code: 'in_progress',name: 'In progress',icon: 'hammer',        color: '#3b82f6', sequence: 40, isClosed: false, isFold: false, isActive: true, description: 'Active execution' },
    { xmlid: 'projects.stage_review',     code: 'review',     name: 'Review',     icon: 'eye',           color: '#a855f7', sequence: 50, isClosed: false, isFold: false, isActive: true, description: 'Stakeholder / client review' },
    { xmlid: 'projects.stage_launched',   code: 'launched',   name: 'Launched',   icon: 'rocket',        color: '#22c55e', sequence: 60, isClosed: true,  isFold: false, isActive: true, description: 'Live / delivered' },
    { xmlid: 'projects.stage_closed',     code: 'closed',     name: 'Closed',     icon: 'archive',       color: '#64748b', sequence: 70, isClosed: true,  isFold: true,  isActive: true, description: 'Archived / financially closed' },
    { xmlid: 'projects.stage_cancelled',  code: 'cancelled',  name: 'Cancelled',  icon: 'circle-slash',  color: '#ef4444', sequence: 90, isClosed: true,  isFold: true,  isActive: true, description: 'Stopped before completion' },
  ],
}
