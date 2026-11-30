import { SubmissionEventTypes, SubmissionTypes } from '@oneblink/types'
import {
  FormStorePayment,
  PaymentDisplayDetailsResult,
  PaymentDisplayFormatters,
  PaymentFailureDetail,
  PaymentProvider,
} from '../types.js'
import generateDisplayDetailDefinitions from '../generateDisplayDetailDefinitions.js'

type BPOINTFormSubmissionPayment = Extract<
  SubmissionTypes.FormSubmissionPayment,
  { type: 'BPOINT' }
>

/** The order of the keys is the order the details are offered in. */
const displayDetailLabels: Record<
  SubmissionEventTypes.BPointPaymentDisplayDetailKey,
  string
> = {
  BPOINT_RECEIPT_NUMBER: 'Receipt Number',
  BPOINT_CRN1: 'CRN 1',
  BPOINT_CRN2: 'CRN 2',
  BPOINT_CRN3: 'CRN 3',
  BPOINT_BILLER_CODE: 'Biller Code',
  BPOINT_CREDIT_CARD_MASK: 'Card Number',
  BPOINT_AMOUNT: 'Amount',
  BPOINT_SURCHARGE_AMOUNT: 'Surcharge Amount',
  BPOINT_PROCESSED_DATE_TIME: 'Processed Date Time',
}

function getFormStorePayment(
  formSubmissionPayment: BPOINTFormSubmissionPayment,
): FormStorePayment {
  const providerTransactionId =
    formSubmissionPayment.paymentTransaction?.TxnNumber
  const providerReceiptNumber =
    formSubmissionPayment.paymentTransaction?.ReceiptNumber

  return {
    status: formSubmissionPayment.status,
    ...(providerTransactionId ? { providerTransactionId } : {}),
    ...(providerReceiptNumber ? { providerReceiptNumber } : {}),
  }
}

function getDisplayDetails(
  formSubmissionPayment: BPOINTFormSubmissionPayment,
  { formatCurrency, formatDateTime }: PaymentDisplayFormatters,
): PaymentDisplayDetailsResult | undefined {
  const { paymentTransaction } = formSubmissionPayment
  if (!paymentTransaction) {
    return
  }
  const amountValue = paymentTransaction.Amount / 100
  const amount = {
    value: amountValue,
    formatted: formatCurrency(amountValue),
  }
  return {
    amount,
    paymentDisplayDetails: [
      {
        key: 'BPOINT_RECEIPT_NUMBER',
        label: displayDetailLabels.BPOINT_RECEIPT_NUMBER,
        value: paymentTransaction.ReceiptNumber,
      },
      {
        key: 'BPOINT_CRN1',
        label: displayDetailLabels.BPOINT_CRN1,
        value: paymentTransaction.Crn1,
      },
      {
        key: 'BPOINT_CRN2',
        label: displayDetailLabels.BPOINT_CRN2,
        value: paymentTransaction.Crn2,
      },
      {
        key: 'BPOINT_CRN3',
        label: displayDetailLabels.BPOINT_CRN3,
        value: paymentTransaction.Crn3,
      },
      {
        key: 'BPOINT_BILLER_CODE',
        label: displayDetailLabels.BPOINT_BILLER_CODE,
        value: paymentTransaction.BillerCode,
      },
      {
        key: 'BPOINT_CREDIT_CARD_MASK',
        label: displayDetailLabels.BPOINT_CREDIT_CARD_MASK,
        value: paymentTransaction.CardDetails.MaskedCardNumber,
      },
      {
        key: 'BPOINT_AMOUNT',
        label: displayDetailLabels.BPOINT_AMOUNT,
        value: amount.formatted,
      },
      {
        key: 'BPOINT_SURCHARGE_AMOUNT',
        label: displayDetailLabels.BPOINT_SURCHARGE_AMOUNT,
        value: formatCurrency(paymentTransaction.AmountSurcharge / 100),
      },
      {
        key: 'BPOINT_PROCESSED_DATE_TIME',
        label: displayDetailLabels.BPOINT_PROCESSED_DATE_TIME,
        value: formatDateTime(paymentTransaction.ProcessedDateTime),
      },
    ],
  }
}

function getFailureDetails(
  formSubmissionPayment: BPOINTFormSubmissionPayment,
): PaymentFailureDetail[] {
  const { paymentTransaction } = formSubmissionPayment
  if (!paymentTransaction) {
    return []
  }

  const details: PaymentFailureDetail[] = []
  if (paymentTransaction.ResponseText) {
    details.push({
      key: 'BPOINT_RESPONSE_TEXT',
      label: 'Response',
      value: paymentTransaction.ResponseText,
    })
  }
  if (paymentTransaction.ResponseCode) {
    details.push({
      key: 'BPOINT_RESPONSE_CODE',
      label: 'Response Code',
      value: paymentTransaction.ResponseCode,
    })
  }
  return details
}

const bpointPaymentProvider: PaymentProvider<BPOINTFormSubmissionPayment> = {
  displayDetailDefinitions:
    generateDisplayDetailDefinitions(displayDetailLabels),
  getFormStorePayment,
  getDisplayDetails,
  getFailureDetails,
}

export default bpointPaymentProvider
