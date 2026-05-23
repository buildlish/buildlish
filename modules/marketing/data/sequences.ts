export default {
  model: 'sequences',
  noupdate: true,
  records: [
    {
      xmlid: 'seq_marketing_campaign',
      name: 'Marketing Campaign',
      code: 'marketing.campaign',
      prefix: 'MKT',
      paddingLength: 6,
      currentValue: 0,
    },
    {
      xmlid: 'seq_marketing_template',
      name: 'Marketing Template',
      code: 'marketing.template',
      prefix: 'TPL',
      paddingLength: 4,
      currentValue: 0,
    },
  ],
}
