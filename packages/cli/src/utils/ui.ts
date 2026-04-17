import chalk from 'chalk'

export const ui = {
  title: (text: string) => console.log(chalk.bold.cyan(`\n  ${text}\n`)),
  success: (text: string) => console.log(chalk.green(`  ✓ ${text}`)),
  error: (text: string) => console.log(chalk.red(`  ✗ ${text}`)),
  warn: (text: string) => console.log(chalk.yellow(`  ⚠ ${text}`)),
  info: (text: string) => console.log(chalk.gray(`  ℹ ${text}`)),
  dim: (text: string) => console.log(chalk.dim(`    ${text}`)),
  blank: () => console.log(),

  label: (key: string, value: string) => {
    console.log(`  ${chalk.gray(key.padEnd(20))} ${value}`)
  },

  table: (headers: string[], rows: string[][]) => {
    const colWidths = headers.map((h, i) => {
      const maxData = rows.reduce((max, row) => Math.max(max, (row[i] || '').length), 0)
      return Math.max(h.length, maxData) + 2
    })

    const headerLine = headers.map((h, i) => chalk.bold(h.padEnd(colWidths[i]))).join('  ')
    const separator = colWidths.map(w => '─'.repeat(w)).join('──')

    console.log(`  ${headerLine}`)
    console.log(`  ${chalk.dim(separator)}`)
    for (const row of rows) {
      const line = row.map((cell, i) => (cell || '').padEnd(colWidths[i])).join('  ')
      console.log(`  ${line}`)
    }
  },

  banner: () => {
    console.log(chalk.cyan(`
  ╔════════════════════════════════════╗
  ║         ${chalk.bold('Buildlish CLI')}             ║
  ║      Modern Modular ERP System     ║
  ╚════════════════════════════════════╝
    `))
  }
}
