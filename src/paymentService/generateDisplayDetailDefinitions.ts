import { SubmissionEventTypes } from '@oneblink/types'
import { PaymentDisplayDetailDefinition } from './types.js'

/**
 * Convert a provider's labels into ordered display detail definitions.
 *
 * Typing `labels` as a `Record` of the provider's keys means a key can not be
 * added to (or removed from) the `@oneblink/types` union without also updating
 * its label here. The order of the keys in `labels` is the order of the
 * definitions.
 */
export default function generateDisplayDetailDefinitions<
  Key extends SubmissionEventTypes.PaymentDisplayDetailKey,
>(labels: Record<Key, string>): PaymentDisplayDetailDefinition[] {
  return (Object.entries(labels) as Array<[Key, string]>).map(
    ([key, label]) => ({ key, label }),
  )
}
