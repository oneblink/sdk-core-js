import { SubmissionEventTypes, SubmissionTypes } from '@oneblink/types'
import {
  FormStorePayment,
  PaymentDisplayDetailsResult,
  PaymentDisplayFormatters,
  PaymentFailureDetail,
  PaymentProvider,
} from '../types.js'
import generateDisplayDetailDefinitions from '../generateDisplayDetailDefinitions.js'

type NSWGovPayFormSubmissionPayment = Extract<
  SubmissionTypes.FormSubmissionPayment,
  { type: 'NSW_GOV_PAY' }
>

/** The order of the keys is the order the details are offered in. */
const displayDetailLabels: Record<
  SubmissionEventTypes.NSWGovPayPaymentDisplayDetailKey,
  string
> = {
  NSW_GOV_PAY_COMPLETION_REFERENCE: 'Completion Reference',
  NSW_GOV_PAY_PAYMENT_REFERENCE: 'Payment Reference',
  NSW_GOV_PAY_BANK_REFERENCE: 'Bank Reference',
  NSW_GOV_PAY_PAYMENT_METHOD: 'Payment Method',
  NSW_GOV_PAY_BPAY_BILLER_CODE: 'BPay Biller Code',
  NSW_GOV_PAY_CREDIT_CARD_NUMBER: 'Card Number',
  NSW_GOV_PAY_AMOUNT: 'Amount',
  NSW_GOV_PAY_SURCHARGE_AMOUNT: 'Surcharge Amount',
  NSW_GOV_PAY_SURCHARGE_GST: 'Surcharge GST',
  NSW_GOV_PAY_CREATED_DATE_TIME: 'Created Date Time',
}

function getFormStorePayment(
  formSubmissionPayment: NSWGovPayFormSubmissionPayment,
): FormStorePayment {
  const providerTransactionId =
    formSubmissionPayment.paymentTransaction?.nswGovPayPaymentReference
  const providerReceiptNumber =
    formSubmissionPayment.paymentTransaction?.agencyCompletionPayment
      ?.paymentCompletionReference

  return {
    status: formSubmissionPayment.status,
    ...(providerTransactionId ? { providerTransactionId } : {}),
    ...(providerReceiptNumber ? { providerReceiptNumber } : {}),
  }
}

function getDisplayDetails(
  formSubmissionPayment: NSWGovPayFormSubmissionPayment,
  { formatCurrency, formatDateTime }: PaymentDisplayFormatters,
): PaymentDisplayDetailsResult | undefined {
  const { paymentTransaction } = formSubmissionPayment
  if (!paymentTransaction || !paymentTransaction.agencyCompletionPayment) {
    return
  }

  const amount = {
    value: paymentTransaction.agencyCompletionPayment.amount,
    formatted: formatCurrency(
      paymentTransaction.agencyCompletionPayment.amount,
    ),
  }
  return {
    amount,
    paymentDisplayDetails: [
      {
        key: 'NSW_GOV_PAY_COMPLETION_REFERENCE',
        label: displayDetailLabels.NSW_GOV_PAY_COMPLETION_REFERENCE,
        value:
          paymentTransaction.agencyCompletionPayment.paymentCompletionReference,
      },
      {
        key: 'NSW_GOV_PAY_PAYMENT_REFERENCE',
        label: displayDetailLabels.NSW_GOV_PAY_PAYMENT_REFERENCE,
        value: paymentTransaction.agencyCompletionPayment.paymentReference,
      },
      {
        key: 'NSW_GOV_PAY_BANK_REFERENCE',
        label: displayDetailLabels.NSW_GOV_PAY_BANK_REFERENCE,
        value: paymentTransaction.agencyCompletionPayment.bankReference,
      },
      {
        key: 'NSW_GOV_PAY_PAYMENT_METHOD',
        label: displayDetailLabels.NSW_GOV_PAY_PAYMENT_METHOD,
        value: paymentTransaction.agencyCompletionPayment.paymentMethod,
      },
      ...(paymentTransaction.agencyCompletionPayment.paymentMethod === 'BPAY' &&
      paymentTransaction.agencyCompletionPayment.bPay?.billerCode
        ? [
            {
              key: 'NSW_GOV_PAY_BPAY_BILLER_CODE' as const,
              label: displayDetailLabels.NSW_GOV_PAY_BPAY_BILLER_CODE,
              value: paymentTransaction.agencyCompletionPayment.bPay.billerCode,
            },
          ]
        : []),
      ...(paymentTransaction.agencyCompletionPayment.paymentMethod === 'CARD'
        ? [
            {
              key: 'NSW_GOV_PAY_CREDIT_CARD_NUMBER' as const,
              label: displayDetailLabels.NSW_GOV_PAY_CREDIT_CARD_NUMBER,
              value: `xxxx xxxx xxxx ${paymentTransaction.agencyCompletionPayment.card?.last4Digits}`,
            },
          ]
        : []),
      {
        key: 'NSW_GOV_PAY_AMOUNT',
        label: displayDetailLabels.NSW_GOV_PAY_AMOUNT,
        value: amount.formatted,
      },
      {
        key: 'NSW_GOV_PAY_SURCHARGE_AMOUNT',
        label: displayDetailLabels.NSW_GOV_PAY_SURCHARGE_AMOUNT,
        value: formatCurrency(
          paymentTransaction.agencyCompletionPayment.surcharge,
        ),
      },
      {
        key: 'NSW_GOV_PAY_SURCHARGE_GST',
        label: displayDetailLabels.NSW_GOV_PAY_SURCHARGE_GST,
        value: formatCurrency(
          paymentTransaction.agencyCompletionPayment.surchargeGst,
        ),
      },
      {
        key: 'NSW_GOV_PAY_CREATED_DATE_TIME',
        label: displayDetailLabels.NSW_GOV_PAY_CREATED_DATE_TIME,
        value: formatDateTime(formSubmissionPayment.createdAt),
      },
    ],
  }
}

/** NSW Gov Pay records a failure reason on `message`, not the transaction. */
function getFailureDetails(): PaymentFailureDetail[] {
  return []
}

const nswGovPayPaymentProvider: PaymentProvider<NSWGovPayFormSubmissionPayment> =
  {
    displayDetailDefinitions:
      generateDisplayDetailDefinitions(displayDetailLabels),
    getFormStorePayment,
    getDisplayDetails,
    getFailureDetails,
  }

export default nswGovPayPaymentProvider
