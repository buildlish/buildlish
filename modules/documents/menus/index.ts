import type { MenuDefinition } from '@buildlish/core'

/**
 * Documents menu — cross-domain. Surfaced under the finance app via
 * the manifest's menus_app="finance", but the menu nodes themselves
 * are scoped to documents and reusable by any other app via menus_app
 * override at install time.
 *
 *   "Workspace" → daily knobs (Documents, Requests, My uploads).
 *   "Library"   → folders + types catalog + field values browser.
 *   "Sharing"   → access grants and public links.
 *   "Setup"     → administrators define DocumentTypes + folder defaults.
 */
export const menus: MenuDefinition[] = [
  {
    name: 'doc.menu.workspace',
    code: 'documents_workspace',
    icon: 'folder-open',
    sequence: 200,
    children: [
      { name: 'doc.menu.documents',         code: 'doc_documents',         model: 'Document',            view_type: 'list',   icon: 'file-text',   sequence: 10 },
      { name: 'doc.menu.documents_board',   code: 'doc_documents_board',   model: 'Document',            view_id: 'document.kanban',  view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'doc.menu.requests',          code: 'doc_requests',          model: 'DocumentRequest',     view_type: 'list',   icon: 'mail-question', sequence: 20 },
      { name: 'doc.menu.requests_board',    code: 'doc_requests_board',    model: 'DocumentRequest',     view_id: 'documentrequest.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 22 },
      { name: 'doc.menu.request_items',     code: 'doc_request_items',     model: 'DocumentRequestItem', view_type: 'list',   icon: 'list-checks', sequence: 30 },
    ],
  },
  {
    name: 'doc.menu.library',
    code: 'documents_library',
    icon: 'library',
    sequence: 210,
    children: [
      { name: 'doc.menu.folders',     code: 'doc_folders',     model: 'DocumentFolder',     view_type: 'list', icon: 'folder-tree', sequence: 10 },
      { name: 'doc.menu.field_values', code: 'doc_field_values', model: 'DocumentFieldValue', view_type: 'list', icon: 'table-2',    sequence: 20 },
      { name: 'doc.menu.versions',    code: 'doc_versions',    model: 'DocumentVersion',    view_type: 'list', icon: 'history',     sequence: 30 },
      { name: 'doc.menu.attachments', code: 'doc_attachments', model: 'DocumentAttachment', view_type: 'list', icon: 'paperclip',   sequence: 40 },
    ],
  },
  {
    name: 'doc.menu.sharing',
    code: 'documents_sharing',
    icon: 'share-2',
    sequence: 220,
    children: [
      { name: 'doc.menu.access_grants', code: 'doc_access_grants', model: 'DocumentAccessGrant', view_type: 'list',   icon: 'key',     sequence: 10 },
      { name: 'doc.menu.public_links',  code: 'doc_public_links',  model: 'DocumentAccessGrant', view_id: 'documentaccessgrant.kanban', view_type: 'kanban', icon: 'link', sequence: 20 },
    ],
  },
  {
    name: 'doc.menu.setup',
    code: 'documents_setup',
    icon: 'settings-2',
    sequence: 290,
    children: [
      { name: 'doc.menu.types',          code: 'doc_types',          model: 'DocumentType', view_type: 'list',   icon: 'shapes',      sequence: 10 },
      { name: 'doc.menu.types_board',    code: 'doc_types_board',    model: 'DocumentType', view_id: 'documenttype.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 12 },
      { name: 'doc.menu.expiring_types', code: 'doc_types_expiring', model: 'DocumentType', view_type: 'list',   icon: 'alarm-clock', sequence: 20 },
      { name: 'doc.menu.target_mappings', code: 'doc_target_mappings', model: 'DocumentTargetMapping', view_type: 'list', icon: 'route',           sequence: 40 },
      { name: 'doc.menu.target_proposals', code: 'doc_target_proposals', model: 'DocumentTargetProposal', view_type: 'list', icon: 'gavel',        sequence: 42 },
      { name: 'doc.menu.target_proposals_board', code: 'doc_target_proposals_board', model: 'DocumentTargetProposal', view_id: 'documenttargetproposal.kanban', view_type: 'kanban', icon: 'kanban-square', sequence: 44 },
    ],
  },
]
