/**
 * Seed a small starter library of accounting AI skills into the
 * standard `ai_skills` registry. Each skill corresponds 1:1 to an
 * AccCopilotAction's `produceBySkillCode`.
 *
 * The `promptTemplate` is intentionally short — production prompts
 * live in versioned skill files; this is the boot value.
 */
export default {
  model: 'ai_skills',
  noupdate: false,
  records: [
    {
      xmlid: 'ai_skill_code_bank_transaction',
      code: 'ai.skill.code_bank_transaction',
      name: 'Code bank transaction',
      description:
        'Given a bank statement line and this customer\'s prior coding history, propose (account, dimensions, memo, tax code) and confidence.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      inputSchemaJson: {
        type: 'object',
        required: ['bankFeedTransactionId'],
        properties: {
          bankFeedTransactionId: { type: 'string', format: 'uuid' },
          priorSimilarTransactionIds: { type: 'array', items: { type: 'string' } },
        },
      },
      outputSchemaJson: {
        type: 'object',
        required: ['accountId', 'confidence'],
        properties: {
          accountId: { type: 'string' },
          dimensionsJson: { type: 'object' },
          memo: { type: 'string' },
          taxCodeId: { type: 'string' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          explanation: { type: 'string' },
        },
      },
      promptTemplate:
        'You are a senior bookkeeper. Given a bank statement line and this customer\'s coding history for similar merchants/memos, propose the correct account and dimensions. Return JSON matching the output schema. Include a one-sentence explanation grounded in the priors.',
    },
    {
      xmlid: 'ai_skill_match_bank_transaction',
      code: 'ai.skill.match_bank_transaction',
      name: 'Match bank transaction',
      description:
        'Propose reconciliation matches between a bank statement line and open ledger records (invoices, bills, expense claims, other payments).',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'You are a reconciliation specialist. Score candidate matches for a bank line against open ledger records. Consider amount, currency, memo tokens, date proximity, and prior confirmed matches for this vendor.',
    },
    {
      xmlid: 'ai_skill_extract_receipt',
      code: 'ai.skill.extract_receipt',
      name: 'Extract receipt',
      description:
        'OCR + LLM extraction from a receipt/invoice image or PDF into line items with tax split.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Extract the vendor, invoice/receipt number, dates, currency, per-line items with quantity/unit price/amount, tax lines, and totals. If tips or discounts appear, capture them as separate lines. Return JSON.',
    },
    {
      xmlid: 'ai_skill_code_expense_line',
      code: 'ai.skill.code_expense_line',
      name: 'Code expense line',
      description:
        'For an extracted receipt line, propose (account, dimensions, project, tax code, billable-to-client flag).',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Given a receipt line and the expense policy + prior coding for similar merchants, propose (account, dimensions, project, tax code, billable flag) with confidence.',
    },
    {
      xmlid: 'ai_skill_code_bill_line',
      code: 'ai.skill.code_bill_line',
      name: 'Code bill line',
      description:
        'For an inbound AP bill line, propose (account, dimensions, tax code, project, PO match).',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Match this bill line to open PO lines when possible; otherwise propose account/dimensions/tax based on vendor history.',
    },
    {
      xmlid: 'ai_skill_propose_journal_entry',
      code: 'ai.skill.propose_journal_entry',
      name: 'Propose journal entry',
      description:
        'Natural-language JE request → balanced multi-line JE.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Convert the user\'s natural-language description of an accounting entry into a balanced JE (Dr = Cr). Preserve their intent, propose realistic accounts from the chart of accounts, and include a rationale referencing the accounting standard (IFRS/US GAAP) when relevant.',
    },
    {
      xmlid: 'ai_skill_propose_accrual',
      code: 'ai.skill.propose_accrual',
      name: 'Propose accrual',
      description:
        'At period end: propose accruals from open POs / received-not-invoiced / bonus / vacation / interest / legal fees.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'You are a controller preparing month-end. Given open POs, GRNI, pay-cycle timing, and prior-month trends, list the accruals you would post with amounts and rationale.',
    },
    {
      xmlid: 'ai_skill_propose_provision_release',
      code: 'ai.skill.propose_provision_release',
      name: 'Propose provision release',
      description:
        'When underlying obligation resolves, propose the release JE.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'For each active provision, assess whether the underlying obligation has resolved (paid, expired, contract closed). If yes, propose a release JE.',
    },
    {
      xmlid: 'ai_skill_propose_fx_revaluation',
      code: 'ai.skill.propose_fx_revaluation',
      name: 'Propose FX revaluation',
      description:
        'Period-end FX revaluation for open FCY balances at closing rate.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Given open FCY balances and the closing rate, compute the revaluation JE per book. Show working.',
    },
    {
      xmlid: 'ai_skill_propose_reclassification',
      code: 'ai.skill.propose_reclassification',
      name: 'Propose reclassification',
      description:
        'Detect probable miscoded entries; propose reclass with reason.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Compare recent entries against typical vendor/account patterns; flag likely miscoding and propose the reclass.',
    },
    {
      xmlid: 'ai_skill_flag_anomaly',
      code: 'ai.skill.flag_anomaly',
      name: 'Flag anomaly',
      description:
        'Statistical + LLM anomaly detection on ledger activity.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Given a JE/invoice/bill and the vendor/account/dimension baseline (mean, stddev, recent trend), score how anomalous it is and explain.',
    },
    {
      xmlid: 'ai_skill_flag_duplicate_payment',
      code: 'ai.skill.flag_duplicate_payment',
      name: 'Flag duplicate payment',
      description:
        'Detect probable duplicate AP payments.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Compare a proposed or newly-recorded payment to prior payments for the same vendor within 60 days. Score duplicate likelihood on amount/invoice-ref/date/memo similarity.',
    },
    {
      xmlid: 'ai_skill_flag_missing_receipt',
      code: 'ai.skill.flag_missing_receipt',
      name: 'Flag missing receipt',
      description:
        'Flag expenses above policy without an attached receipt.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
    },
    {
      xmlid: 'ai_skill_propose_close_task',
      code: 'ai.skill.propose_close_task',
      name: 'Propose close task',
      description:
        'Suggest close-checklist items based on prior periods + open documents.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
    },
    {
      xmlid: 'ai_skill_narrate_variance',
      code: 'ai.skill.narrate_variance',
      name: 'Narrate variance',
      description:
        'Plain-English narrative of a budget-vs-actual delta.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
      promptTemplate:
        'Given a budget line and its actual, decompose the delta into top drivers (accounts, vendors, projects, categories) and produce a two-paragraph narrative a CFO could read at a board meeting.',
    },
    {
      xmlid: 'ai_skill_propose_dimension_tags',
      code: 'ai.skill.propose_dimension_tags',
      name: 'Propose dimension tags',
      description:
        'Propose analytical dimensions on existing entries from prior signals.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
    },
    {
      xmlid: 'ai_skill_suggest_write_off',
      code: 'ai.skill.suggest_write_off',
      name: 'Suggest write-off',
      description:
        'For long-aged AR with exhausted collections, propose write-off.',
      module: 'accounting-copilot',
      category: 'accounting',
      version: 1,
      isActive: true,
    },
  ],
}
