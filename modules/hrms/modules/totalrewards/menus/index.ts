import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Total Rewards',
    code: 'hrtr_main',
    icon: 'gift',
    sequence: 10,
    children: [
      { name: 'My total rewards', code: 'hrtr_mine',     model: 'TotalRewardsStatement', view_type: 'list',   icon: 'user',         sequence: 10 },
      { name: 'All statements',   code: 'hrtr_all',      model: 'TotalRewardsStatement', view_type: 'kanban', icon: 'layers',       sequence: 20 },
    ],
  },
  {
    name: 'Pay Equity',
    code: 'hrtr_equity',
    icon: 'scale',
    sequence: 20,
    children: [
      { name: 'Equity checks',  code: 'hrtr_checks',     model: 'PayEquityCheck',        view_type: 'kanban', icon: 'shield-check', sequence: 10 },
    ],
  },
  {
    name: 'Market data',
    code: 'hrtr_market',
    icon: 'bar-chart',
    sequence: 30,
    children: [
      { name: 'Benchmarks',     code: 'hrtr_bench',      model: 'MarketBenchmark',       view_type: 'list',   icon: 'globe',        sequence: 10 },
    ],
  },
]
