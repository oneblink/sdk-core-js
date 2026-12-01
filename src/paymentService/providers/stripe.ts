import { SubmissionEventTypes, SubmissionTypes } from '@oneblink/types'
import {
  FormStorePayment,
  PaymentDisplayDetail,
  PaymentDisplayDetailsResult,
  PaymentDisplayFormatters,
  PaymentFailureDetail,
  PaymentProvider,
} from '../types.js'
import generateDisplayDetailDefinitions from '../generateDisplayDetailDefinitions.js'

type StripeFormSubmissionPayment = Extract<
  SubmissionTypes.FormSubmissionPayment,
  { type: 'STRIPE' }
>

/** The order of the keys is the order the details are offered in. */
const displayDetailLabels: Record<
  SubmissionEventTypes.StripePaymentDisplayDetailKey,
  string
> = {
  STRIPE_PAYMENT_INTENT_ID: 'Payment Intent ID',
  STRIPE_CHARGE_ID: 'Charge ID',
  STRIPE_RECEIPT_NUMBER: 'Receipt Number',
  STRIPE_CUSTOMER_EMAIL: 'Customer Email',
  STRIPE_CARD_BRAND: 'Card Brand',
  STRIPE_CREDIT_CARD_MASK: 'Card Number',
  STRIPE_AMOUNT: 'Amount',
  STRIPE_CREATED_DATE_TIME: 'Created Date Time',
  STRIPE_CHARGED_DATE_TIME: 'Charged Date Time',
}

function getFormStorePayment(
  formSubmissionPayment: StripeFormSubmissionPayment,
): FormStorePayment {
  const paymentIntent =
    formSubmissionPayment.paymentTransaction?.checkoutSession?.payment_intent
  // The Checkout Session ID is not used because it is not shown to users. A
  // payment has no PaymentIntent until the customer submits it.
  const providerTransactionId = paymentIntent?.id
  // The receipt number is only set once Stripe has sent a receipt, so it can be
  // missing for a payment that has just completed. The Charge ID is used in its
  // place so there is always a reference to the payment once it is charged.
  const providerReceiptNumber =
    paymentIntent?.latest_charge?.receipt_number ||
    paymentIntent?.latest_charge?.id

  return {
    status: formSubmissionPayment.status,
    ...(providerTransactionId ? { providerTransactionId } : {}),
    ...(providerReceiptNumber ? { providerReceiptNumber } : {}),
  }
}

function getDisplayDetails(
  formSubmissionPayment: StripeFormSubmissionPayment,
  { formatCurrency, formatDateTime }: PaymentDisplayFormatters,
): PaymentDisplayDetailsResult | undefined {
  const checkoutSession =
    formSubmissionPayment.paymentTransaction?.checkoutSession
  if (typeof checkoutSession?.amount_total !== 'number') {
    return
  }

  // Stripe amounts are in the smallest currency unit (e.g. cents)
  const amountValue = checkoutSession.amount_total / 100
  const amount = {
    value: amountValue,
    formatted: formatCurrency(amountValue),
  }
  const paymentIntent = checkoutSession.payment_intent
  const card = paymentIntent.latest_charge.payment_method_details?.card
  const receiptNumber = paymentIntent.latest_charge.receipt_number

  const paymentDisplayDetails: PaymentDisplayDetail[] = [
    {
      key: 'STRIPE_PAYMENT_INTENT_ID',
      label: displayDetailLabels.STRIPE_PAYMENT_INTENT_ID,
      value: paymentIntent.id,
    },
    {
      key: 'STRIPE_CHARGE_ID',
      label: displayDetailLabels.STRIPE_CHARGE_ID,
      value: paymentIntent.latest_charge.id,
    },
  ]
  if (receiptNumber) {
    paymentDisplayDetails.push({
      key: 'STRIPE_RECEIPT_NUMBER',
      label: displayDetailLabels.STRIPE_RECEIPT_NUMBER,
      value: receiptNumber,
    })
  }
  if (checkoutSession.customer_details?.email) {
    paymentDisplayDetails.push({
      key: 'STRIPE_CUSTOMER_EMAIL',
      label: displayDetailLabels.STRIPE_CUSTOMER_EMAIL,
      value: checkoutSession.customer_details.email,
    })
  }
  if (card?.brand) {
    paymentDisplayDetails.push({
      key: 'STRIPE_CARD_BRAND',
      label: displayDetailLabels.STRIPE_CARD_BRAND,
      value: card.brand,
    })
  }
  if (card?.last4) {
    paymentDisplayDetails.push({
      key: 'STRIPE_CREDIT_CARD_MASK',
      label: displayDetailLabels.STRIPE_CREDIT_CARD_MASK,
      value: `xxxx xxxx xxxx ${card.last4}`,
    })
  }
  paymentDisplayDetails.push(
    {
      key: 'STRIPE_AMOUNT',
      label: displayDetailLabels.STRIPE_AMOUNT,
      value: amount.formatted,
    },
    {
      key: 'STRIPE_CREATED_DATE_TIME',
      label: displayDetailLabels.STRIPE_CREATED_DATE_TIME,
      // Stripe timestamps are in seconds since the Unix epoch
      value: formatDateTime(
        new Date(checkoutSession.created * 1000).toISOString(),
      ),
    },
    {
      key: 'STRIPE_CHARGED_DATE_TIME',
      label: displayDetailLabels.STRIPE_CHARGED_DATE_TIME,
      // The Charge is the card payment itself, so this is when the card was
      // charged. Stripe timestamps are in seconds since the Unix epoch
      value: formatDateTime(
        new Date(paymentIntent.latest_charge.created * 1000).toISOString(),
      ),
    },
  )

  return {
    amount,
    paymentDisplayDetails,
  }
}

/**
 * The Checkout Session is only stored once the payment completes, so there are
 * no provider response fields for a failed payment.
 */
function getFailureDetails(): PaymentFailureDetail[] {
  return []
}

const stripePaymentProvider: PaymentProvider<StripeFormSubmissionPayment> = {
  displayDetailDefinitions:
    generateDisplayDetailDefinitions(displayDetailLabels),
  getFormStorePayment,
  getDisplayDetails,
  getFailureDetails,
}

export default stripePaymentProvider
