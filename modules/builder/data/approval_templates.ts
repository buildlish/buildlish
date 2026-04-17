/**
 * Pre-built approval workflow templates that users can apply to their models.
 * Each template includes states, transitions, and the approval logic pattern.
 */

export interface ApprovalTemplate {
  name: string
  code: string
  description: string
  icon: string
  category: string
  workflow: {
    field: string
    states: Record<string, { label: string; sequence: number; color: string }>
    transitions: Array<{ from: string | string[]; to: string; label: string; groups?: string[] }>
  }
  approvalFields?: Array<{ name: string; type: string; label: string }>
}

export const approvalTemplates: ApprovalTemplate[] = [
  {
    name: 'Simple Approval',
    code: 'simple_approval',
    description: 'Draft → Submitted → Approved/Rejected. Single-level approval.',
    icon: 'check-circle',
    category: 'General',
    workflow: {
      field: 'status',
      states: {
        draft:     { label: 'Draft',     sequence: 1, color: '#6366f1' },
        submitted: { label: 'Submitted', sequence: 2, color: '#f59e0b' },
        approved:  { label: 'Approved',  sequence: 3, color: '#22c55e' },
        rejected:  { label: 'Rejected',  sequence: 4, color: '#ef4444' },
      },
      transitions: [
        { from: 'draft',     to: 'submitted', label: 'Submit' },
        { from: 'submitted', to: 'approved',  label: 'Approve', groups: ['manager'] },
        { from: 'submitted', to: 'rejected',  label: 'Reject',  groups: ['manager'] },
        { from: 'rejected',  to: 'draft',     label: 'Revise' },
        { from: 'approved',  to: 'draft',     label: 'Reopen' },
      ],
    },
    approvalFields: [
      { name: 'approvedBy', type: 'uuid', label: 'Approved By' },
      { name: 'approvedAt', type: 'timestamptz', label: 'Approved At' },
      { name: 'rejectionReason', type: 'text', label: 'Rejection Reason' },
    ],
  },
  {
    name: 'Multi-Level Approval',
    code: 'multi_level_approval',
    description: 'Draft → Manager Approval → Director Approval → Approved. Two-level hierarchy.',
    icon: 'git-branch',
    category: 'General',
    workflow: {
      field: 'status',
      states: {
        draft:             { label: 'Draft',              sequence: 1, color: '#6366f1' },
        pending_manager:   { label: 'Pending Manager',    sequence: 2, color: '#f59e0b' },
        pending_director:  { label: 'Pending Director',   sequence: 3, color: '#3b82f6' },
        approved:          { label: 'Approved',           sequence: 4, color: '#22c55e' },
        rejected:          { label: 'Rejected',           sequence: 5, color: '#ef4444' },
      },
      transitions: [
        { from: 'draft',            to: 'pending_manager',  label: 'Submit' },
        { from: 'pending_manager',  to: 'pending_director', label: 'Manager Approve', groups: ['manager'] },
        { from: 'pending_manager',  to: 'rejected',         label: 'Reject', groups: ['manager'] },
        { from: 'pending_director', to: 'approved',          label: 'Director Approve', groups: ['director'] },
        { from: 'pending_director', to: 'rejected',         label: 'Reject', groups: ['director'] },
        { from: 'rejected',         to: 'draft',            label: 'Revise' },
      ],
    },
    approvalFields: [
      { name: 'managerApprovedBy', type: 'uuid', label: 'Manager' },
      { name: 'managerApprovedAt', type: 'timestamptz', label: 'Manager Approved At' },
      { name: 'directorApprovedBy', type: 'uuid', label: 'Director' },
      { name: 'directorApprovedAt', type: 'timestamptz', label: 'Director Approved At' },
      { name: 'rejectionReason', type: 'text', label: 'Rejection Reason' },
    ],
  },
  {
    name: 'Purchase Approval',
    code: 'purchase_approval',
    description: 'Quotation → Confirmed → Purchase Order → Received → Done. With cancellation.',
    icon: 'shopping-cart',
    category: 'Procurement',
    workflow: {
      field: 'status',
      states: {
        draft:     { label: 'Quotation',      sequence: 1, color: '#6366f1' },
        confirmed: { label: 'Confirmed',      sequence: 2, color: '#3b82f6' },
        ordered:   { label: 'Purchase Order', sequence: 3, color: '#f59e0b' },
        received:  { label: 'Received',       sequence: 4, color: '#22c55e' },
        done:      { label: 'Done',           sequence: 5, color: '#16a34a' },
        cancelled: { label: 'Cancelled',      sequence: 6, color: '#ef4444' },
      },
      transitions: [
        { from: 'draft',     to: 'confirmed', label: 'Confirm' },
        { from: 'confirmed', to: 'ordered',   label: 'Create PO', groups: ['purchase_manager'] },
        { from: 'ordered',   to: 'received',  label: 'Receive' },
        { from: 'received',  to: 'done',      label: 'Validate' },
        { from: ['draft', 'confirmed', 'ordered'], to: 'cancelled', label: 'Cancel' },
        { from: 'cancelled', to: 'draft',     label: 'Reset to Draft' },
      ],
    },
  },
  {
    name: 'Expense Approval',
    code: 'expense_approval',
    description: 'Draft → Submitted → Approved → Posted → Paid. Finance workflow.',
    icon: 'receipt',
    category: 'Finance',
    workflow: {
      field: 'status',
      states: {
        draft:     { label: 'Draft',     sequence: 1, color: '#6366f1' },
        submitted: { label: 'Submitted', sequence: 2, color: '#f59e0b' },
        approved:  { label: 'Approved',  sequence: 3, color: '#3b82f6' },
        posted:    { label: 'Posted',    sequence: 4, color: '#22c55e' },
        paid:      { label: 'Paid',      sequence: 5, color: '#16a34a' },
        refused:   { label: 'Refused',   sequence: 6, color: '#ef4444' },
      },
      transitions: [
        { from: 'draft',     to: 'submitted', label: 'Submit' },
        { from: 'submitted', to: 'approved',  label: 'Approve', groups: ['manager'] },
        { from: 'submitted', to: 'refused',   label: 'Refuse',  groups: ['manager'] },
        { from: 'approved',  to: 'posted',    label: 'Post to Journal', groups: ['accountant'] },
        { from: 'posted',    to: 'paid',      label: 'Register Payment', groups: ['accountant'] },
        { from: 'refused',   to: 'draft',     label: 'Reset to Draft' },
      ],
    },
    approvalFields: [
      { name: 'approvedBy', type: 'uuid', label: 'Approved By' },
      { name: 'approvedAt', type: 'timestamptz', label: 'Approved At' },
      { name: 'postedBy', type: 'uuid', label: 'Posted By' },
      { name: 'paidAt', type: 'timestamptz', label: 'Paid At' },
      { name: 'refusalReason', type: 'text', label: 'Refusal Reason' },
    ],
  },
  {
    name: 'Leave Request',
    code: 'leave_approval',
    description: 'New → Pending → Approved/Refused. HR leave request workflow.',
    icon: 'calendar-off',
    category: 'HR',
    workflow: {
      field: 'status',
      states: {
        draft:    { label: 'Draft',    sequence: 1, color: '#6366f1' },
        pending:  { label: 'Pending',  sequence: 2, color: '#f59e0b' },
        approved: { label: 'Approved', sequence: 3, color: '#22c55e' },
        refused:  { label: 'Refused',  sequence: 4, color: '#ef4444' },
      },
      transitions: [
        { from: 'draft',   to: 'pending',  label: 'Request' },
        { from: 'pending', to: 'approved', label: 'Approve', groups: ['manager', 'hr'] },
        { from: 'pending', to: 'refused',  label: 'Refuse',  groups: ['manager', 'hr'] },
        { from: 'refused', to: 'draft',    label: 'Reset' },
        { from: 'approved', to: 'refused', label: 'Cancel',  groups: ['hr'] },
      ],
    },
    approvalFields: [
      { name: 'approvedBy', type: 'uuid', label: 'Approved By' },
      { name: 'approvedAt', type: 'timestamptz', label: 'Approved At' },
      { name: 'refusalReason', type: 'text', label: 'Refusal Reason' },
    ],
  },
  {
    name: 'Document Review',
    code: 'document_review',
    description: 'Draft → In Review → Approved → Published. Content/document lifecycle.',
    icon: 'file-check',
    category: 'General',
    workflow: {
      field: 'status',
      states: {
        draft:      { label: 'Draft',       sequence: 1, color: '#6366f1' },
        in_review:  { label: 'In Review',   sequence: 2, color: '#f59e0b' },
        approved:   { label: 'Approved',    sequence: 3, color: '#3b82f6' },
        published:  { label: 'Published',   sequence: 4, color: '#22c55e' },
        archived:   { label: 'Archived',    sequence: 5, color: '#94a3b8' },
      },
      transitions: [
        { from: 'draft',      to: 'in_review',  label: 'Submit for Review' },
        { from: 'in_review',  to: 'approved',   label: 'Approve', groups: ['reviewer'] },
        { from: 'in_review',  to: 'draft',      label: 'Request Changes' },
        { from: 'approved',   to: 'published',  label: 'Publish' },
        { from: 'published',  to: 'archived',   label: 'Archive' },
        { from: 'archived',   to: 'draft',      label: 'Unarchive' },
      ],
    },
  },
  {
    name: 'Kanban Pipeline',
    code: 'kanban_pipeline',
    description: 'New → Qualified → Proposal → Won/Lost. Sales/CRM pipeline.',
    icon: 'kanban',
    category: 'Sales',
    workflow: {
      field: 'stage',
      states: {
        new:       { label: 'New',       sequence: 1, color: '#6366f1' },
        qualified: { label: 'Qualified', sequence: 2, color: '#3b82f6' },
        proposal:  { label: 'Proposal',  sequence: 3, color: '#f59e0b' },
        won:       { label: 'Won',       sequence: 4, color: '#22c55e' },
        lost:      { label: 'Lost',      sequence: 5, color: '#ef4444' },
      },
      transitions: [
        { from: 'new',       to: 'qualified', label: 'Qualify' },
        { from: 'qualified', to: 'proposal',  label: 'Send Proposal' },
        { from: 'proposal',  to: 'won',       label: 'Mark Won' },
        { from: ['new', 'qualified', 'proposal'], to: 'lost', label: 'Mark Lost' },
        { from: 'lost',      to: 'new',       label: 'Reopen' },
      ],
    },
  },
]

export default approvalTemplates
