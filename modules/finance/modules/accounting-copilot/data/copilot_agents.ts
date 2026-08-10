/**
 * Seed a set of accounting-domain AI agents into the standard
 * `ai_agents` registry. Each agent orchestrates one or more of the
 * skills from copilot_skills.ts to fulfil a role: the "recon copilot",
 * the "close copilot", the "controller copilot", etc.
 *
 * Agent-level tool-grant + budget wiring can be added later by
 * pointing `ai_tool_grants` / `ai_budgets` at these agent codes.
 */
export default {
  model: 'ai_agents',
  noupdate: false,
  records: [
    {
      xmlid: 'ai_agent_recon_copilot',
      code: 'ai.agent.recon_copilot',
      name: 'Reconciliation Copilot',
      description:
        'Sweeps new bank-feed transactions: attempts to auto-code and to match to open ledger records. Escalates uncertain cases to the human review queue.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.code_bank_transaction',
        'ai.skill.match_bank_transaction',
      ],
      defaultPlaybookHint:
        'For each new AccBankFeedTransaction: (1) try a rule-based match; if none, (2) call match skill; if still ambiguous, (3) call code skill to at least propose a JE. Emit ai_suggestions per outcome.',
    },
    {
      xmlid: 'ai_agent_receipts_copilot',
      code: 'ai.agent.receipts_copilot',
      name: 'Receipts Copilot',
      description:
        'Processes inbound receipts (email inbox, uploads, mobile camera). Runs OCR + LLM extraction, then codes lines against policy.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.extract_receipt',
        'ai.skill.code_expense_line',
        'ai.skill.flag_missing_receipt',
      ],
    },
    {
      xmlid: 'ai_agent_ap_copilot',
      code: 'ai.agent.ap_copilot',
      name: 'AP Bills Copilot',
      description:
        'Codes vendor bills, matches to POs, flags duplicate payments before they post.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.code_bill_line',
        'ai.skill.flag_duplicate_payment',
        'ai.skill.propose_dimension_tags',
      ],
    },
    {
      xmlid: 'ai_agent_gl_copilot',
      code: 'ai.agent.gl_copilot',
      name: 'General Ledger Copilot',
      description:
        'Answers "post this JE for me" in natural language, proposes reclassifications, suggests dimension tags on existing entries.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.propose_journal_entry',
        'ai.skill.propose_reclassification',
        'ai.skill.propose_dimension_tags',
      ],
    },
    {
      xmlid: 'ai_agent_close_copilot',
      code: 'ai.agent.close_copilot',
      name: 'Close Copilot',
      description:
        'Runs during month-end/quarter-end: proposes accruals, provision releases, FX revaluation, close-checklist tasks.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.propose_accrual',
        'ai.skill.propose_provision_release',
        'ai.skill.propose_fx_revaluation',
        'ai.skill.propose_close_task',
      ],
    },
    {
      xmlid: 'ai_agent_controller_copilot',
      code: 'ai.agent.controller_copilot',
      name: 'Controller Copilot',
      description:
        'The senior review layer: anomaly detection, duplicate-payment risk, variance narration for the CFO.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.flag_anomaly',
        'ai.skill.flag_duplicate_payment',
        'ai.skill.narrate_variance',
      ],
    },
    {
      xmlid: 'ai_agent_collections_copilot',
      code: 'ai.agent.collections_copilot',
      name: 'Collections Copilot',
      description:
        'For long-aged AR: proposes payment plans, dunning cadence adjustments, and write-offs where recovery is exhausted.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      allowedSkillCodesJson: [
        'ai.skill.suggest_write_off',
      ],
    },
  ],
}
