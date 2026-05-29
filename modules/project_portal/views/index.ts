/**
 * Admin-side views — for the operators managing the portal (issuing
 * invites, reviewing feedback, watching engagement). The portal users
 * themselves don't use these; they get the React shell.
 */
type FieldMap = Record<string, any>

const auto = (id: string, model: string, cols: FieldMap, opts?: any) => [
  {
    id: `${id}.list`, name: id, model, type: 'list', module: 'project_portal', is_default: true,
    definition: {
      id: `${id}.list`, name: id, type: 'list', model,
      search: true, create: true, edit: true, delete: true,
      orderBy: opts?.orderBy ?? ['-createdAt'],
      fields: cols, filters: opts?.filters,
    },
  },
  {
    id: `${id}.form`, name: id, model, type: 'form', module: 'project_portal', is_default: true,
    definition: {
      id: `${id}.form`, name: id, type: 'form', model, edit: true,
      fields: cols,
      layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
    },
  },
]

export const allViews = [
  ...auto('portalclientuser', 'ProjectClientUser', {
    userId:              { type: 'many2one', string: 'User',           reference: 'users' },
    contactId:           { type: 'many2one', string: 'Contact',        reference: 'contacts' },
    companyContactId:    { type: 'many2one', string: 'Company',        reference: 'contacts' },
    displayName:         { type: 'string',   string: 'Display name' },
    avatarUrl:           { type: 'url',      string: 'Avatar' },
    timezone:            { type: 'string',   string: 'Timezone' },
    locale:              { type: 'string',   string: 'Locale' },
    receiveStatusEmails: { type: 'boolean',  string: 'Status emails' },
    statusEmailFrequency:{ type: 'enum',     string: 'Frequency' },
    welcomeEmailSentAt:  { type: 'datetime', string: 'Welcomed at',   readonly: true },
    firstLoginAt:        { type: 'datetime', string: 'First login',   readonly: true },
    lastLoginAt:         { type: 'datetime', string: 'Last login',    readonly: true },
    loginCount:          { type: 'integer',  string: 'Login count',   readonly: true },
    portalThemeId:       { type: 'many2one', string: 'Theme override', reference: 'company_themes' },
    isActive:            { type: 'boolean',  string: 'Active' },
    notes:               { type: 'text',     string: 'Notes' },
  }, { orderBy: ['displayName'] }),

  ...auto('portaltoken', 'ProjectPortalAccessToken', {
    token:           { type: 'string',   string: 'Token', readonly: true },
    projectId:       { type: 'many2one', string: 'Project',  reference: 'projects' },
    inviteeEmail:    { type: 'email',    string: 'Email' },
    inviteeName:     { type: 'string',   string: 'Name' },
    inviteeContactId:{ type: 'many2one', string: 'Contact',  reference: 'contacts' },
    state:           { type: 'enum',     string: 'State' },
    expiresAt:       { type: 'datetime', string: 'Expires at' },
    redeemedAt:      { type: 'datetime', string: 'Redeemed at', readonly: true },
    redeemedByUserId:{ type: 'many2one', string: 'Redeemed by', reference: 'users' },
    revokedAt:       { type: 'datetime', string: 'Revoked at',  readonly: true },
    revokedById:     { type: 'many2one', string: 'Revoked by',  reference: 'users' },
    issuedById:      { type: 'many2one', string: 'Issued by',   reference: 'users' },
    useCount:        { type: 'integer',  string: 'Uses',        readonly: true },
    maxUses:         { type: 'integer',  string: 'Max uses' },
    message:         { type: 'text',     string: 'Invite message' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'active',   name: 'Active',   domain: [['state', '=', 'active']] },
      { id: 'redeemed', name: 'Redeemed', domain: [['state', '=', 'redeemed']] },
      { id: 'expired',  name: 'Expired',  domain: [['state', '=', 'expired']] },
      { id: 'revoked',  name: 'Revoked',  domain: [['state', '=', 'revoked']] },
    ],
  }),

  ...auto('portalvisit', 'ProjectPortalVisit', {
    userId:    { type: 'many2one', string: 'User',     reference: 'users' },
    projectId: { type: 'many2one', string: 'Project',  reference: 'projects' },
    page:      { type: 'string',   string: 'Page' },
    routePath: { type: 'string',   string: 'Path' },
    referrer:  { type: 'string',   string: 'Referrer' },
    durationMs:{ type: 'integer',  string: 'Duration (ms)' },
    deviceKind:{ type: 'enum',     string: 'Device' },
    ipAddress: { type: 'string',   string: 'IP' },
  }, { orderBy: ['-createdAt'] }),

  ...auto('portalfeedback', 'ProjectPortalFeedback', {
    projectId:        { type: 'many2one', string: 'Project',  reference: 'projects' },
    fromUserId:       { type: 'many2one', string: 'From user', reference: 'users' },
    fromContactId:    { type: 'many2one', string: 'From contact', reference: 'contacts' },
    kind:             { type: 'enum',     string: 'Kind' },
    subject:          { type: 'string',   string: 'Subject' },
    body:             { type: 'text',     string: 'Body' },
    rating:           { type: 'integer',  string: 'Rating' },
    sentiment:        { type: 'decimal',  string: 'Sentiment', readonly: true },
    state:            { type: 'enum',     string: 'State' },
    handledById:      { type: 'many2one', string: 'Handled by', reference: 'users' },
    acknowledgedAt:   { type: 'datetime', string: 'Acked at',   readonly: true },
    resolvedAt:       { type: 'datetime', string: 'Resolved at',readonly: true },
    convertedToTaskId:{ type: 'many2one', string: 'Task',  reference: 'project_tasks' },
    convertedToRiskId:{ type: 'many2one', string: 'Risk',  reference: 'project_risks' },
    response:         { type: 'text',     string: 'Response' },
    isAnonymous:      { type: 'boolean',  string: 'Anonymous' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'new',         name: 'New',          domain: [['state', '=', 'new']] },
      { id: 'unresolved',  name: 'Unresolved',   domain: [['state', 'not in', ['resolved', 'closed']]] },
      { id: 'low_rating',  name: 'Low rating',   domain: [['rating', '<', 6]] },
      { id: 'change_req',  name: 'Change requests', domain: [['kind', '=', 'change_request']] },
    ],
  }),
]
