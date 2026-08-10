import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * analytics.recommend_intervention — given a concerning KPI (or an
 * anomaly the previous skill just flagged), propose interventions
 * mapped from KPI code to a small deterministic playbook. The LLM
 * elaborates + prioritises; the mapping keeps recommendations
 * grounded and predictable.
 */
export default class RecommendInterventionSkill extends BaseSkill {
  readonly name = 'analytics.recommend_intervention'
  readonly description = 'For a concerning HR KPI, propose interventions drawn from a KPI → playbook mapping.'
  readonly inputSchema = {
    type: 'object',
    required: ['kpiCode'],
    properties: { kpiCode: { type: 'string' }, scopeKind: { type: 'string' }, scopeId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const playbook: Record<string, Array<{ action: string; owner: string; rationale: string }>> = {
      attrition_12mo_pct: [
        { action: 'Run stay interviews with top-quartile performers in affected teams', owner: 'HRBP', rationale: 'Highest ROI intervention on live risk signals.' },
        { action: 'Review compa-ratio for regretted leavers vs stayers', owner: 'Total Rewards', rationale: 'Isolate pay-driven vs manager-driven attrition.' },
        { action: 'Trigger manager-effectiveness pulse survey', owner: 'People Ops', rationale: 'Manager quality is the #1 lever on voluntary attrition.' },
      ],
      time_to_fill_days: [
        { action: 'Review job description + salary band vs market', owner: 'TA lead', rationale: 'Uncompetitive JDs stall pipelines.' },
        { action: 'Open referral bonus window for affected roles', owner: 'TA lead', rationale: 'Fastest path to shortlist.' },
        { action: 'Audit interview-loop slot availability', owner: 'TA ops', rationale: 'Slot scarcity is a hidden bottleneck.' },
      ],
      engagement_index: [
        { action: 'Publish action-planning template to team leads', owner: 'People Ops', rationale: 'Engagement improves when teams see visible follow-through.' },
        { action: 'Schedule listening sessions in bottom-quartile teams', owner: 'HRBP', rationale: 'Localised concerns need localised answers.' },
      ],
      pay_equity_gap_pct: [
        { action: 'Commission independent pay-equity audit for affected class', owner: 'CHRO + Legal', rationale: 'Structural fixes need audited baselines.' },
        { action: 'Freeze off-cycle raises in affected scope until audit complete', owner: 'Total Rewards', rationale: 'Prevents drift widening the gap.' },
      ],
      absenteeism_days_per_employee: [
        { action: 'Return-to-work interview cadence review', owner: 'Line Manager + HRBP', rationale: 'Bradford factor cuts materialise from these conversations.' },
        { action: 'Ergonomics / workspace safety audit', owner: 'Safety Officer', rationale: 'Physical drivers behind repeated short absences.' },
      ],
      overtime_pct_of_hours: [
        { action: 'Run attendance.recommend_roster with tighter fairness weight', owner: 'Ops Manager', rationale: 'Redistribute load; cut overtime dependency.' },
        { action: 'Review headcount plan variance for affected teams', owner: 'HRBP', rationale: 'Sustained OT usually signals under-hire.' },
      ],
      case_first_response_hours_avg: [
        { action: 'Enable cases.suggest_reply auto-draft for L1 queries', owner: 'HR Ops Lead', rationale: 'Compresses response times without loss of quality.' },
        { action: 'Rebalance case queue among specialists', owner: 'HR Ops Lead', rationale: 'Load imbalance is the usual cause.' },
      ],
    }
    const items = playbook[input.kpiCode] ?? [
      { action: 'Confirm data quality: is the snapshot missing recent inputs?', owner: 'Analytics', rationale: 'Rule out ingestion issues first.' },
      { action: 'Segment by tenure / grade / gender / branch to isolate driver', owner: 'HRBP', rationale: 'Aggregate change is rarely uniform.' },
    ]

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.analytics',
      skillCode: this.name,
      subjectModel: 'hr_kpi_snapshots',
      subjectId: input.scopeId ?? 'kpi',
      kind: 'suggest_action',
      summary: `${items.length} intervention(s) proposed for ${input.kpiCode}`,
      proposal: { kind: 'intervention_plan', kpiCode: input.kpiCode, items },
      explanation: 'Drawn from KPI → playbook mapping; assistant elaborates + prioritises.',
      confidence: 0.85,
      status: 'pending',
    })
    return { success: true, message: `${items.length} intervention(s)`, output: { items } }
  }
}
