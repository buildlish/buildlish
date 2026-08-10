/**
 * Sample cash-pool templates — the two most common shapes.
 * Tenants link real bank accounts after install.
 */
export default {
  model: 'acc_cash_pools',
  noupdate: true,
  records: [
    {
      xmlid: 'tre.pool_zba_local',
      code: 'zba_local_subsidiary', name: 'ZBA — local subsidiary',
      description: 'Zero-balance physical pool: every day, subsidiary cash sweeps up to HQ header.',
      poolKind: 'physical_zero_balance', currencyCode: 'USD',
      interestAttributionMethod: 'time_weighted', state: 'draft',
    },
    {
      xmlid: 'tre.pool_notional_multi_ccy',
      code: 'notional_multi_currency', name: 'Notional multi-currency pool',
      description: 'Notional pooling — balances offset across currencies without physical movement; interest attributed pro-rata.',
      poolKind: 'notional', isCrossBorder: true,
      interestAttributionMethod: 'pro_rata_balance', state: 'draft',
    },
  ],
}
