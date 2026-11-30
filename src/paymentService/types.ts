import { SubmissionEventTypes, SubmissionTypes } from '@oneblink/types'
import { ReplaceInjectablesFormatters } from '../submissionService.js'

export type FormStorePayment = NonNullable<
  SubmissionTypes.FormStoreRecord['payment']
>

export type PaymentDisplayDetail = {
  label: string
  value: string
  /** A unique key across payment providers to identify the detail */
  key: SubmissionEventTypes.PaymentDisplayDetailKey
}

/**
 * A payment detail that can be displayed (or mapped) for a payment type. This
 * is the single place the `label` for a `key` is defined, so labels shown for a
 * payment match the labels offered when mapping to a payment detail.
 */
export type PaymentDisplayDetailDefinition = {
  /** A unique key across payment providers to identify the detail */
  key: SubmissionEventTypes.PaymentDisplayDetailKey
  label: string
}

export type PaymentDisplayDetailsResult = {
  amount: {
    value: number
    formatted: string
  }
  paymentDisplayDetails: PaymentDisplayDetail[]
}

export type PaymentDisplayFormatters = Pick<
  ReplaceInjectablesFormatters,
  'formatCurrency' | 'formatDate' | 'formatDateTime'
>

export type PaymentFailureDetail = {
  label: string
  value: string
  /** A unique key across payment providers to identify the failure detail. */
  key: string
}

/**
 * Pure transforms for a payment provider. Implementations must not perform
 * HTTP or other I/O — they only accept known types and return values.
 */
export interface PaymentProvider<
  T extends SubmissionTypes.FormSubmissionPayment,
> {
  /**
   * Every payment detail this provider can display, in the order they should be
   * offered. Used to build the labels in `getDisplayDetails`.
   */
  displayDetailDefinitions: PaymentDisplayDetailDefinition[]
  getFormStorePayment(formSubmissionPayment: T): FormStorePayment
  getDisplayDetails(
    formSubmissionPayment: T,
    formatters: PaymentDisplayFormatters,
  ): PaymentDisplayDetailsResult | undefined
  /** Provider response fields for a payment that did not succeed. */
  getFailureDetails(formSubmissionPayment: T): PaymentFailureDetail[]
}
