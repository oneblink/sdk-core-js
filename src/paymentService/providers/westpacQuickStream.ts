import { SubmissionEventTypes, SubmissionTypes } from '@oneblink/types'
import {
  FormStorePayment,
  PaymentDisplayDetailsResult,
  PaymentDisplayFormatters,
  PaymentFailureDetail,
  PaymentProvider,
} from '../types.js'
import generateDisplayDetailDefinitions from '../generateDisplayDetailDefinitions.js'

type WestpacQuickStreamFormSubmissionPayment = Extract<
  SubmissionTypes.FormSubmissionPayment,
  { type: 'WESTPAC_QUICK_STREAM' }
>

/** The order of the keys is the order the details are offered in. */
const displayDetailLabels: Record<
  SubmissionEventTypes.WestpacQuickStreamPaymentDisplayDetailKey,
  string
> = {
  WESTPAC_QUICK_STREAM_RECEIPT_NUMBER: 'Receipt Number',
  WESTPAC_QUICK_STREAM_PAYMENT_REFERENCE_NUMBER: 'Payment Reference',
  WESTPAC_QUICK_STREAM_CUSTOMER_REFERENCE_NUMBER: 'Customer Reference Number',
  WESTPAC_QUICK_STREAM_AMOUNT: 'Amount',
  WESTPAC_QUICK_STREAM_SURCHARGE_AMOUNT: 'Surcharge Amount',
  WESTPAC_QUICK_STREAM_SETTLEMENT_DATE: 'Settlement Date',
}

function getFormStorePayment(
  formSubmissionPayment: WestpacQuickStreamFormSubmissionPayment,
): FormStorePayment {
  const providerTransactionId =
    formSubmissionPayment.paymentTransaction?.paymentReferenceNumber
  const providerReceiptNumber =
    formSubmissionPayment.paymentTransaction?.receiptNumber

  return {
    status: formSubmissionPayment.status,
    ...(providerTransactionId ? { providerTransactionId } : {}),
    ...(providerReceiptNumber ? { providerReceiptNumber } : {}),
  }
}

function getDisplayDetails(
  formSubmissionPayment: WestpacQuickStreamFormSubmissionPayment,
  { formatCurrency, formatDate }: PaymentDisplayFormatters,
): PaymentDisplayDetailsResult | undefined {
  const { paymentTransaction } = formSubmissionPayment
  if (!paymentTransaction) {
    return
  }

  const amount = {
    value: paymentTransaction.totalAmount.amount,
    formatted: formatCurrency(
      parseFloat(paymentTransaction.totalAmount.amount.toString()),
    ),
  }

  return {
    amount,
    paymentDisplayDetails: [
      {
        key: 'WESTPAC_QUICK_STREAM_RECEIPT_NUMBER',
        label: displayDetailLabels.WESTPAC_QUICK_STREAM_RECEIPT_NUMBER,
        value: paymentTransaction.receiptNumber,
      },
      {
        key: 'WESTPAC_QUICK_STREAM_PAYMENT_REFERENCE_NUMBER',
        label:
          displayDetailLabels.WESTPAC_QUICK_STREAM_PAYMENT_REFERENCE_NUMBER,
        value: paymentTransaction.paymentReferenceNumber,
      },
      {
        key: 'WESTPAC_QUICK_STREAM_CUSTOMER_REFERENCE_NUMBER',
        label:
          displayDetailLabels.WESTPAC_QUICK_STREAM_CUSTOMER_REFERENCE_NUMBER,
        value: paymentTransaction.customerReferenceNumber,
      },
      {
        key: 'WESTPAC_QUICK_STREAM_AMOUNT',
        label: displayDetailLabels.WESTPAC_QUICK_STREAM_AMOUNT,
        value: amount.formatted,
      },
      ...(paymentTransaction.surchargeAmount.amount
        ? [
            {
              key: 'WESTPAC_QUICK_STREAM_SURCHARGE_AMOUNT' as const,
              label: displayDetailLabels.WESTPAC_QUICK_STREAM_SURCHARGE_AMOUNT,
              value: formatCurrency(
                parseFloat(
                  paymentTransaction.surchargeAmount.amount.toString(),
                ),
              ),
            },
          ]
        : []),
      {
        key: 'WESTPAC_QUICK_STREAM_SETTLEMENT_DATE',
        label: displayDetailLabels.WESTPAC_QUICK_STREAM_SETTLEMENT_DATE,
        value: formatDate(paymentTransaction.settlementDate),
      },
    ],
  }
}

function getFailureDetails(
  formSubmissionPayment: WestpacQuickStreamFormSubmissionPayment,
): PaymentFailureDetail[] {
  const { paymentTransaction } = formSubmissionPayment
  if (!paymentTransaction) {
    return []
  }

  const details: PaymentFailureDetail[] = []
  if (paymentTransaction.responseDescription) {
    details.push({
      key: 'WESTPAC_QUICK_STREAM_RESPONSE_DESCRIPTION',
      label: 'Response',
      value: paymentTransaction.responseDescription,
    })
  }
  if (paymentTransaction.responseCode) {
    details.push({
      key: 'WESTPAC_QUICK_STREAM_RESPONSE_CODE',
      label: 'Response Code',
      value: paymentTransaction.responseCode,
    })
  }
  return details
}

const westpacQuickStreamPaymentProvider: PaymentProvider<WestpacQuickStreamFormSubmissionPayment> =
  {
    displayDetailDefinitions:
      generateDisplayDetailDefinitions(displayDetailLabels),
    getFormStorePayment,
    getDisplayDetails,
    getFailureDetails,
  }

export default westpacQuickStreamPaymentProvider
