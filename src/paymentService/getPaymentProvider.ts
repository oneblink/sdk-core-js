import { SubmissionTypes } from '@oneblink/types'
import { PaymentProvider } from './types.js'
import bpointPaymentProvider from './providers/bpoint.js'
import cpPayPaymentProvider from './providers/cpPay.js'
import nswGovPayPaymentProvider from './providers/nswGovPay.js'
import stripePaymentProvider from './providers/stripe.js'
import westpacQuickStreamPaymentProvider from './providers/westpacQuickStream.js'

const paymentProvidersMap: Record<
  SubmissionTypes.FormSubmissionPayment['type'],
  PaymentProvider<SubmissionTypes.FormSubmissionPayment>
> = {
  BPOINT: bpointPaymentProvider,
  CP_PAY: cpPayPaymentProvider,
  NSW_GOV_PAY: nswGovPayPaymentProvider,
  STRIPE: stripePaymentProvider,
  WESTPAC_QUICK_STREAM: westpacQuickStreamPaymentProvider,
}

/**
 * Resolve every pure payment provider implementation.
 *
 * @returns
 */
export function getAllPaymentProviders(): Array<
  PaymentProvider<SubmissionTypes.FormSubmissionPayment>
> {
  return Object.values(paymentProvidersMap)
}

/**
 * Resolve the pure payment provider implementation for a payment type.
 *
 * @param type
 * @returns
 */
export default function getPaymentProvider(
  type: SubmissionTypes.FormSubmissionPayment['type'],
): PaymentProvider<SubmissionTypes.FormSubmissionPayment> {
  // eslint-disable-next-line security/detect-object-injection -- type is a typed payment type union
  return paymentProvidersMap[type]
}
