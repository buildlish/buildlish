import { BaseModel, Model } from '@buildlish/core'

/**
 * HrKnowledgeArticle — an entry in the HR knowledge base / employee
 * handbook. Consumed by the `cases.suggest_reply` skill to ground
 * AI-drafted replies in the actual company policy. Every AI reply
 * cites the article ids it drew from so HR can verify the answer.
 */
@Model({
  tableName: 'hr_knowledge_articles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A knowledge-base article the AI grounds case replies in. Ranked, versioned, and cited.',
    module: 'hrms.cases',
    nameField: 'title',
    summaryFields: ['code', 'title', 'category', 'version', 'isPublished'],
  },
})
export class HrKnowledgeArticle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    title: { type: 'string', required: true, length: 400 },
    slug: { type: 'string', length: 400, unique: true },
    category: {
      type: 'enum',
      enumName: 'hr_kb_article_category_enum',
      enum: ['general', 'benefits', 'payroll', 'leave', 'attendance', 'onboarding', 'offboarding', 'expenses', 'compensation', 'career_development', 'policy', 'code_of_conduct', 'harassment', 'safety', 'dei', 'accommodation', 'wellness', 'travel', 'it', 'legal_compliance', 'other'],
      required: true,
    },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    languageCode: { type: 'string', length: 10, default: 'en_US' },

    // Content
    summary: { type: 'text', help: 'One-paragraph TL;DR shown when the article is offered as a suggestion.' },
    bodyMarkdown: { type: 'text' },
    bodyHtml: { type: 'text' },
    keyTerms: { type: 'jsonb', help: 'Boosted terms used for retrieval.' },
    faqPairs: { type: 'jsonb', help: 'Array of {question, answer} for direct-match responses.' },
    embedding: { type: 'jsonb', help: 'Vector embedding for semantic search — populated by an indexer.' },

    // Governance
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    reviewedByLegalAt: { type: 'datetime' },
    lastReviewedAt: { type: 'datetime' },
    nextReviewDueAt: { type: 'datetime' },
    isSensitive: { type: 'boolean', default: false },

    // Publication
    isPublished: { type: 'boolean', default: false },
    publishedAt: { type: 'datetime' },
    version: { type: 'integer', default: 1 },
    parentArticleId: { type: 'uuid', reference: { table: 'hr_knowledge_articles', field: 'id', onDelete: 'SET NULL' } },
    externalReferenceUrl: { type: 'string', length: 500 },

    // Analytics
    viewCount: { type: 'integer', default: 0 },
    aiCitationCount: { type: 'integer', default: 0 },
    helpfulCount: { type: 'integer', default: 0 },
    unhelpfulCount: { type: 'integer', default: 0 },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['slug'] },
    { columns: ['category'] },
    { columns: ['isPublished'] },
    { columns: ['languageCode'] },
  ]
}
