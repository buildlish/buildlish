export default {
  model: 'sequences',
  noupdate: true,
  records: [
    {
      xmlid: 'seq_marketing_campaign',
      name: 'Marketing Campaign',
      code: 'marketing.campaign',
      prefix: 'MKT',
      padding: 6,
      nextNumber: 1,
    },
    {
      xmlid: 'seq_marketing_template',
      name: 'Marketing Template',
      code: 'marketing.template',
      prefix: 'TPL',
      padding: 4,
      nextNumber: 1,
    },
  ],
}
