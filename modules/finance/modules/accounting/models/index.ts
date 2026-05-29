import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { AccountType } from './AccountType.model'
export { Account } from './Account.model'
export { AccountPurpose } from './AccountPurpose.model'
export { Journal } from './Journal.model'
export { JournalEntry } from './JournalEntry.model'
export { JournalLine } from './JournalLine.model'
export { Tax } from './Tax.model'
export { TaxGroup } from './TaxGroup.model'
export { FiscalYear } from './FiscalYear.model'
export { AccountingPeriod } from './AccountingPeriod.model'
export { BankStatement } from './BankStatement.model'
export { BankStatementLine } from './BankStatementLine.model'
export { Reconciliation } from './Reconciliation.model'
export { AnalyticAccount } from './AnalyticAccount.model'
export { CurrencyRate } from './CurrencyRate.model'
export { PaymentTerm } from './PaymentTerm.model'
export { FiscalPosition } from './FiscalPosition.model'
export { Invoice } from './Invoice.model'
export { InvoiceLine } from './InvoiceLine.model'
export { PaymentScheduleLine } from './PaymentScheduleLine.model'
export { Payment } from './Payment.model'
export { PaymentAllocation } from './PaymentAllocation.model'
export { FollowupAction } from './FollowupAction.model'
export { BankAccount } from './BankAccount.model'
export { LedgerEntry } from './LedgerEntry.model'
export { MatchRule } from './MatchRule.model'
export { MatchRun } from './MatchRun.model'

import { AccountType } from './AccountType.model'
import { Account } from './Account.model'
import { AccountPurpose } from './AccountPurpose.model'
import { Journal } from './Journal.model'
import { JournalEntry } from './JournalEntry.model'
import { JournalLine } from './JournalLine.model'
import { Tax } from './Tax.model'
import { TaxGroup } from './TaxGroup.model'
import { FiscalYear } from './FiscalYear.model'
import { AccountingPeriod } from './AccountingPeriod.model'
import { BankStatement } from './BankStatement.model'
import { BankStatementLine } from './BankStatementLine.model'
import { Reconciliation } from './Reconciliation.model'
import { AnalyticAccount } from './AnalyticAccount.model'
import { CurrencyRate } from './CurrencyRate.model'
import { PaymentTerm } from './PaymentTerm.model'
import { FiscalPosition } from './FiscalPosition.model'
import { Invoice } from './Invoice.model'
import { InvoiceLine } from './InvoiceLine.model'
import { PaymentScheduleLine } from './PaymentScheduleLine.model'
import { Payment } from './Payment.model'
import { PaymentAllocation } from './PaymentAllocation.model'
import { FollowupAction } from './FollowupAction.model'
import { BankAccount } from './BankAccount.model'
import { LedgerEntry } from './LedgerEntry.model'
import { MatchRule } from './MatchRule.model'
import { MatchRun } from './MatchRun.model'

export const registerAccountingModels = async (): Promise<void> => {
  const models = [
    CurrencyRate,
    AccountType,
    Account,
    AccountPurpose,
    Tax,
    TaxGroup,
    FiscalYear,
    AccountingPeriod,
    AnalyticAccount,
    Journal,
    JournalEntry,
    JournalLine,
    BankAccount,
    BankStatement,
    BankStatementLine,
    Reconciliation,
    PaymentTerm,
    FiscalPosition,
    Invoice,
    InvoiceLine,
    PaymentScheduleLine,
    Payment,
    PaymentAllocation,
    FollowupAction,
    LedgerEntry,
    MatchRule,
    MatchRun,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
