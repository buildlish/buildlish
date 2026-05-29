/**
 * Engagement driver taxonomy — seeded from the Business Explained
 * engagement book + Gallup Q12 + Culture Amp benchmark drivers. Tags
 * survey questions by driver so per-driver scoring is a single
 * aggregation.
 */
export default {
  model: 'hr_engagement_drivers',
  noupdate: false,
  records: [
    { xmlid: 'hreng.driver_leadership',       code: 'leadership',           name: 'Senior leadership',           category: 'leadership',           sequence: 10, color: '#0f172a', icon: 'star',           isActive: true, description: "Confidence in senior leadership's vision and decisions" },
    { xmlid: 'hreng.driver_manager',          code: 'manager_effectiveness',name: 'Manager effectiveness',      category: 'manager_effectiveness',sequence: 20, color: '#6366f1', icon: 'user-check',     isActive: true, description: "Quality of the relationship with one's direct manager" },
    { xmlid: 'hreng.driver_recognition',      code: 'recognition',          name: 'Recognition',                 category: 'recognition',          sequence: 30, color: '#f59e0b', icon: 'award',          isActive: true, description: 'Feeling appreciated for contributions and effort' },
    { xmlid: 'hreng.driver_growth',           code: 'growth_development',   name: 'Growth & development',       category: 'growth_development',   sequence: 40, color: '#10b981', icon: 'trending-up',    isActive: true, description: 'Opportunities to learn, develop new skills, advance' },
    { xmlid: 'hreng.driver_compensation',     code: 'compensation',         name: 'Compensation & rewards',     category: 'compensation',         sequence: 50, color: '#f97316', icon: 'banknote',       isActive: true, description: 'Fair pay, benefits and total rewards' },
    { xmlid: 'hreng.driver_culture',          code: 'culture',              name: 'Culture & values',           category: 'culture',              sequence: 60, color: '#a855f7', icon: 'heart',          isActive: true, description: 'Alignment with company values and culture' },
    { xmlid: 'hreng.driver_communication',    code: 'communication',        name: 'Communication',              category: 'communication',        sequence: 70, color: '#0ea5e9', icon: 'message-circle', isActive: true, description: 'Clarity, frequency and transparency of communication' },
    { xmlid: 'hreng.driver_wellbeing',        code: 'wellbeing',            name: 'Wellbeing',                  category: 'wellbeing',            sequence: 80, color: '#22d3ee', icon: 'heart-pulse',    isActive: true, description: 'Physical, mental and emotional wellbeing at work' },
    { xmlid: 'hreng.driver_inclusion',        code: 'inclusion',            name: 'Inclusion & belonging',      category: 'inclusion',            sequence: 90, color: '#ec4899', icon: 'users',          isActive: true, description: 'Feeling included, respected, able to be authentic' },
    { xmlid: 'hreng.driver_autonomy',         code: 'autonomy',             name: 'Autonomy & ownership',       category: 'autonomy',             sequence: 100, color: '#64748b', icon: 'sliders',       isActive: true, description: 'Freedom to decide how to do the job' },
    { xmlid: 'hreng.driver_purpose',          code: 'purpose_meaning',      name: 'Purpose & meaning',          category: 'purpose_meaning',      sequence: 110, color: '#84cc16', icon: 'compass',       isActive: true, description: 'Meaningful work connected to a purpose larger than self' },
    { xmlid: 'hreng.driver_worklife',         code: 'work_life_balance',    name: 'Work-life balance',          category: 'work_life_balance',    sequence: 120, color: '#06b6d4', icon: 'balance-scale', isActive: true, description: 'Sustainable balance between work and personal life' },
    { xmlid: 'hreng.driver_peers',            code: 'peer_relationships',   name: 'Peer relationships',         category: 'peer_relationships',   sequence: 130, color: '#fb7185', icon: 'users-round',   isActive: true, description: 'Trust and connection with teammates' },
    { xmlid: 'hreng.driver_workload',         code: 'workload',             name: 'Workload',                   category: 'workload',             sequence: 140, color: '#eab308', icon: 'gauge',         isActive: true, description: 'Appropriate workload, not overloaded or underused' },
    { xmlid: 'hreng.driver_tools',            code: 'tools_resources',      name: 'Tools & resources',          category: 'tools_resources',      sequence: 150, color: '#9333ea', icon: 'wrench',        isActive: true, description: 'Having the tools, resources and information needed to do the job' },
    { xmlid: 'hreng.driver_environment',      code: 'physical_environment', name: 'Physical environment',       category: 'physical_environment', sequence: 160, color: '#475569', icon: 'home',          isActive: true, description: 'Quality of workspace, ergonomics, facilities' },
  ],
}
