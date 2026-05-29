import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { PaymentProvider } from './PaymentProvider.model'
export { ProcessorAccount } from './ProcessorAccount.model'
export { PaymentSession } from './PaymentSession.model'
export { PaymentEvent } from './PaymentEvent.model'
export { PaymentRefundOp } from './PaymentRefundOp.model'
export { Payout } from './Payout.model'

import { PaymentProvider } from './PaymentProvider.model'
import { ProcessorAccount } from './ProcessorAccount.model'
import { PaymentSession } from './PaymentSession.model'
import { PaymentEvent } from './PaymentEvent.model'
import { PaymentRefundOp } from './PaymentRefundOp.model'
import { Payout } from './Payout.model'

export const registerAccountingPaymentsGatewayModels = async (): Promise<void> => {
  const models = [PaymentProvider, ProcessorAccount, PaymentSession, Payout, PaymentRefundOp, PaymentEvent]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
