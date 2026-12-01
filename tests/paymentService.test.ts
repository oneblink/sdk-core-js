import { describe, expect, it } from 'vitest'
import {
  FormTypes,
  SubmissionEventTypes,
  SubmissionTypes,
} from '@oneblink/types'
import { paymentService } from '../src'

describe('checkForPaymentEvent', () => {
  const amountElementId = 'amount-element-id'
  const amountElement: FormTypes.NumberElement = {
    id: amountElementId,
    name: 'Amount',
    type: 'number',
    label: 'Amount',
    readOnly: false,
    required: false,
    conditionallyShow: false,
    requiresAllConditionallyShowPredicates: false,
    isElementLookup: false,
    isDataLookup: false,
    isSlider: false,
  }

  const createForm = (
    paymentEvent: SubmissionEventTypes.FormPaymentEvent,
    elements: FormTypes.FormElement[] = [amountElement],
  ): FormTypes.Form =>
    ({
      id: 1,
      name: 'Payment Form',
      description: '',
      organisationId: 'org',
      formsAppEnvironmentId: 1,
      formsAppIds: [],
      elements,
      isAuthenticated: false,
      isMultiPage: false,
      postSubmissionAction: 'CLOSE',
      cancelAction: 'CLOSE',
      submissionEvents: [],
      tags: [],
      paymentEvents: [paymentEvent],
      publishStartDate: undefined,
      publishEndDate: undefined,
      unpublishedUserMessage: undefined,
      createdAt: '2024-09-11T12:00:00.000Z',
      updatedAt: '2024-09-11T12:00:00.000Z',
    }) satisfies FormTypes.Form

  const dateHelpers = {
    submissionTimestamp: '2024-09-11T12:00:00.000Z',
    parseDayOnlyDate: (value: string) => new Date(`${value}T00:00:00.000Z`),
    addDaysToDate: (date: Date, days: number) => {
      date.setUTCDate(date.getUTCDate() + days)
      return date
    },
    startOfDay: (date: Date) => {
      date.setUTCHours(0, 0, 0, 0)
      return date
    },
    endOfDay: (date: Date) => {
      date.setUTCHours(23, 59, 59, 999)
      return date
    },
  }

  it('resolves amount from elementId', () => {
    const paymentSubmissionEvent: SubmissionEventTypes.FormPaymentEvent = {
      type: 'CP_PAY',
      configuration: {
        amountType: 'FORM_ELEMENT',
        elementId: amountElementId,
        gatewayId: 'gateway-id',
      },
    }
    const result = paymentService.checkForPaymentEvent({
      definition: createForm(paymentSubmissionEvent),
      submission: { Amount: 42.5 },
      ...dateHelpers,
    })
    expect(result).toEqual({
      paymentSubmissionEvent,
      amount: 42.5,
    })
  })

  it('throws when elementId amount is present but not a number', () => {
    expect(() =>
      paymentService.checkForPaymentEvent({
        definition: createForm({
          type: 'CP_PAY',
          configuration: {
            amountType: 'FORM_ELEMENT',
            elementId: amountElementId,
            gatewayId: 'gateway-id',
          },
        }),
        submission: { Amount: 'not-a-number' },
        ...dateHelpers,
      }),
    ).toThrow(
      '[PAYMENT_AMOUNT_NOT_NUMBER] The configuration required to make a payment is incorrect. Please contact your administrator to ensure your application configuration has been completed successfully.',
    )
  })

  it('resolves amount from paymentAmount', () => {
    const paymentSubmissionEvent: SubmissionEventTypes.FormPaymentEvent = {
      type: 'CP_PAY',
      configuration: {
        amountType: 'NUMBER',
        paymentAmount: 99.95,
        gatewayId: 'gateway-id',
      },
    }
    const result = paymentService.checkForPaymentEvent({
      definition: createForm(paymentSubmissionEvent, []),
      submission: {},
      ...dateHelpers,
    })
    expect(result).toEqual({
      paymentSubmissionEvent,
      amount: 99.95,
    })
  })

  it('resolves amount from paymentCalculation', () => {
    const quantityElement: FormTypes.NumberElement = {
      ...amountElement,
      id: 'quantity-element-id',
      name: 'Quantity',
      label: 'Quantity',
    }
    const priceElement: FormTypes.NumberElement = {
      ...amountElement,
      id: 'price-element-id',
      name: 'Price',
      label: 'Price',
    }
    const paymentSubmissionEvent: SubmissionEventTypes.FormPaymentEvent = {
      type: 'CP_PAY',
      configuration: {
        amountType: 'EXPRESSION',
        paymentCalculation: '{ELEMENT:Quantity} * {ELEMENT:Price}',
        gatewayId: 'gateway-id',
      },
    }
    const result = paymentService.checkForPaymentEvent({
      definition: createForm(paymentSubmissionEvent, [
        quantityElement,
        priceElement,
      ]),
      submission: { Quantity: 3, Price: 12.5 },
      ...dateHelpers,
    })
    expect(result).toEqual({
      paymentSubmissionEvent,
      amount: 37.5,
    })
  })

  it('returns undefined when paymentCalculation is missing submission values', () => {
    const result = paymentService.checkForPaymentEvent({
      definition: createForm({
        type: 'CP_PAY',
        configuration: {
          amountType: 'EXPRESSION',
          paymentCalculation: '{ELEMENT:Amount}',
          gatewayId: 'gateway-id',
        },
      }),
      submission: {},
      ...dateHelpers,
    })
    expect(result).toBeUndefined()
  })

  it('throws when paymentCalculation references a missing form element', () => {
    expect(() =>
      paymentService.checkForPaymentEvent({
        definition: createForm(
          {
            type: 'CP_PAY',
            configuration: {
              amountType: 'EXPRESSION',
              paymentCalculation: '{ELEMENT:Missing}',
              gatewayId: 'gateway-id',
            },
          },
          [],
        ),
        submission: {},
        ...dateHelpers,
      }),
    ).toThrow(
      '[PAYMENT_EXPRESSION_MISSING_FORM_ELEMENTS] We could not find the configuration required to make a payment. Please contact your administrator to ensure your application configuration has been completed successfully.',
    )
  })

  it('throws when paymentCalculation omits the repeatableSet parent path', () => {
    const itemsElement: FormTypes.RepeatableSetElement = {
      id: 'items',
      name: 'Items',
      type: 'repeatableSet',
      label: 'Items',
      conditionallyShow: false,
      requiresAllConditionallyShowPredicates: false,
      elements: [amountElement],
    }
    expect(() =>
      paymentService.checkForPaymentEvent({
        definition: createForm(
          {
            type: 'CP_PAY',
            configuration: {
              amountType: 'EXPRESSION',
              // Amount lives under Items; root {ELEMENT:Amount} is not a valid path
              paymentCalculation: '{ELEMENT:Amount}',
              gatewayId: 'gateway-id',
            },
          },
          [itemsElement],
        ),
        // Submission also has no root Amount, which previously caused a silent
        // MISSING_VALUES skip instead of a configuration error.
        submission: {},
        ...dateHelpers,
      }),
    ).toThrow(
      '[PAYMENT_EXPRESSION_MISSING_FORM_ELEMENTS] We could not find the configuration required to make a payment. Please contact your administrator to ensure your application configuration has been completed successfully.',
    )
  })

  it('returns undefined when amount is 0', () => {
    const result = paymentService.checkForPaymentEvent({
      definition: createForm({
        type: 'CP_PAY',
        configuration: {
          amountType: 'NUMBER',
          paymentAmount: 0,
          gatewayId: 'gateway-id',
        },
      }),
      submission: {},
      ...dateHelpers,
    })
    expect(result).toBeUndefined()
  })

  it('throws when amountType and elementId are not set', () => {
    expect(() =>
      paymentService.checkForPaymentEvent({
        definition: createForm({
          type: 'CP_PAY',
          configuration: {
            gatewayId: 'gateway-id',
          } as SubmissionEventTypes.CPPaySubmissionEvent['configuration'],
        }),
        submission: {},
        ...dateHelpers,
      }),
    ).toThrow(
      '[PAYMENT_MISSING_ELEMENT_ID] We could not find the configuration required to make a payment. Please contact your administrator to ensure your application configuration has been completed successfully.',
    )
  })

  it('returns undefined when there is no payment event', () => {
    const result = paymentService.checkForPaymentEvent({
      definition: {
        ...createForm({
          type: 'CP_PAY',
          configuration: {
            amountType: 'NUMBER',
            paymentAmount: 10,
            gatewayId: 'gateway-id',
          },
        }),
        paymentEvents: [],
      },
      submission: {},
      ...dateHelpers,
    })
    expect(result).toBeUndefined()
  })
})

const stripeFormSubmissionPayment: Extract<
  SubmissionTypes.FormSubmissionPayment,
  { type: 'STRIPE' }
> = {
  type: 'STRIPE',
  id: '1',
  createdAt: '2024-09-11T12:00:00.000Z',
  formId: 1,
  status: 'SUCCEEDED',
  submissionId: '111111111111',
  updatedAt: '2024-09-11T12:00:00.000Z',
  paymentTransaction: {
    redirectUrl: 'redirectUrl',
    integrationEnvironmentId: '1',
    checkoutSessionId: 'cs_test_123',
    checkoutSession: {
      id: 'cs_test_123',
      object: 'checkout.session',
      amount_total: 12345,
      currency: 'usd',
      created: 1726056000,
      customer_details: {
        email: 'customer@example.com',
        name: 'Customer',
      },
      livemode: false,
      payment_status: 'paid',
      status: 'complete',
      payment_intent: {
        id: 'pi_test_123',
        object: 'payment_intent',
        amount_received: 12345,
        created: 1726056000,
        status: 'succeeded',
        latest_charge: {
          id: 'ch_test_123',
          receipt_number: '1234-5678',
          object: 'charge',
          amount: 12345,
          created: 1726056000,
          status: 'succeeded',
          payment_method_details: {
            type: 'card',
            card: {
              brand: 'visa',
              last4: '4242',
            },
          },
        },
      },
    },
  },
}

describe('getDisplayDetailsFromFormSubmissionPayment', () => {
  const formatters = {
    formatCurrency: (amount: number) => `$${amount.toFixed(2)}`,
    formatDateTime: () => '11/09/2024 12:00:00 PM',
    formatDate: () => '11/09/2024',
  }

  /**
   * Every detail displayed for a payment must be offered (with the same label)
   * by the definitions used when mapping to a payment detail.
   */
  const expectLabelsToMatchDefinitions = (
    formSubmissionPayment: SubmissionTypes.FormSubmissionPayment,
  ) => {
    const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
      formSubmissionPayment,
      formatters,
    )
    const definitions = paymentService.getDisplayDetailDefinitions(
      formSubmissionPayment.type,
    )
    expect(details?.paymentDisplayDetails.length).toBeGreaterThan(0)
    for (const { key, label } of details?.paymentDisplayDetails ?? []) {
      expect(definitions).toContainEqual({ key, label })
    }
  }

  describe('NSW Gov Pay', () => {
    const formSubmissionPayment: SubmissionTypes.FormSubmissionPayment = {
      type: 'NSW_GOV_PAY',
      id: '1',
      createdAt: '2024-09-11T12:00:00.000Z',
      formId: 1,
      status: 'SUCCEEDED',
      submissionId: '111111111111',
      updatedAt: '2024-09-11T12:00:00.000Z',
      paymentTransaction: {
        agencyCompletionPayment: {
          paymentCompletionReference: '111111111111',
          paymentReference: '222222222222',
          bankReference: '333333333333',
          paymentMethod: 'CARD',
          amount: 123.45,
          surcharge: 12.34,
          surchargeGst: 2.34,
          agencyTransactionId: 'agencyTransactionId',
          bPay: {
            billerCode: 'billerCode',
            crn: 'crn',
            processingDate: '2024-09-11T12:00:00.000Z',
          },
          card: {
            last4Digits: '4242',
            cardPresent: true,
            cardType: 'VISA',
          },
        },
        integrationPrimaryAgencyId: '1',
        nswGovPayPaymentReference: 'nswGovPayPaymentReference',
        redirectUrl: 'redirectUrl',
      },
    }

    it('gets the correct details', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        formSubmissionPayment,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('uses the labels from the display detail definitions', () => {
      expectLabelsToMatchDefinitions(formSubmissionPayment)
    })

    it('using BPAY', () => {
      const paymentTransaction = formSubmissionPayment.paymentTransaction
      if (!paymentTransaction?.agencyCompletionPayment) {
        throw new Error('Expected NSW GovPay paymentTransaction')
      }

      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        {
          ...formSubmissionPayment,
          paymentTransaction: {
            ...paymentTransaction,
            agencyCompletionPayment: {
              ...paymentTransaction.agencyCompletionPayment,
              paymentMethod: 'BPAY',
            },
          },
        },
        formatters,
      )

      expect(
        details?.paymentDisplayDetails.find(
          (d) => d.key === 'NSW_GOV_PAY_BPAY_BILLER_CODE',
        )?.value,
      ).toBe('billerCode')
    })
  })
  describe('Bpoint', () => {
    const formSubmissionPayment: SubmissionTypes.FormSubmissionPayment = {
      type: 'BPOINT',
      id: '1',
      createdAt: '2024-09-11T12:00:00.000Z',
      formId: 1,
      status: 'SUCCEEDED',
      submissionId: '111111111111',
      updatedAt: '2024-09-11T12:00:00.000Z',
      paymentTransaction: {
        Amount: 12345,
        AmountSurcharge: 1234,
        Action: 'PAYMENT',
        AmountOriginal: 12345,
        ReceiptNumber: 'receiptNumber',
        BillerCode: 'billerCode',
        Crn1: 'crn1',
        Crn2: 'crn2',
        Crn3: 'crn3',
        // @ts-expect-error incomplete because type is large
        CardDetails: {
          MaskedCardNumber: 'creditCardMask',
        },
        ProcessedDateTime: '2024-09-11T12:00:00.000Z',
      },
    }
    it('gets the correct details', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        formSubmissionPayment,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('uses the labels from the display detail definitions', () => {
      expectLabelsToMatchDefinitions(formSubmissionPayment)
    })
  })
  describe('CP Pay', () => {
    const formSubmissionPaymentv1: SubmissionTypes.FormSubmissionPayment = {
      type: 'CP_PAY',
      id: '1',
      createdAt: '2024-09-11T12:00:00.000Z',
      formId: 1,
      status: 'SUCCEEDED',
      submissionId: '111111111111',
      updatedAt: '2024-09-11T12:00:00.000Z',
      // @ts-expect-error incomplete because type is large
      paymentTransaction: {
        cpPayVersion: 'v1',
        transactionId: '123',
        orderNumber: 'orderNumber',
        paymentTypeId: 1,
        lastFour: '1234',
        amount: 123.45,
        createdAt: '2024-09-11T12:00:00.000Z',
      },
    }
    const formSubmissionPaymentv2: SubmissionTypes.FormSubmissionPayment = {
      type: 'CP_PAY',
      id: '1',
      createdAt: '2024-09-11T12:00:00.000Z',
      formId: 1,
      status: 'SUCCEEDED',
      submissionId: '111111111111',
      updatedAt: '2024-09-11T12:00:00.000Z',
      // @ts-expect-error incomplete because type is large
      paymentTransaction: {
        cpPayVersion: 'v2',
        result: {
          id: '123',
          externalReferenceId: 'externalReferenceId',
          paymentType: 'CreditDebitCard',
          lastFour: '1234',
          amount: 123.45,
          createdOnUtc: '2024-09-11T12:00:00.000Z',
        },
      },
    }

    it('gets the correct details - v1', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        formSubmissionPaymentv1,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('gets the correct details - v2', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        formSubmissionPaymentv2,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('uses the labels from the display detail definitions', () => {
      expectLabelsToMatchDefinitions(formSubmissionPaymentv1)
      expectLabelsToMatchDefinitions(formSubmissionPaymentv2)
    })
  })

  describe('Westpac', () => {
    const formSubmissionPayment: SubmissionTypes.FormSubmissionPayment = {
      type: 'WESTPAC_QUICK_STREAM',
      id: '1',
      createdAt: '2024-09-11T12:00:00.000Z',
      formId: 1,
      status: 'SUCCEEDED',
      submissionId: '111111111111',
      updatedAt: '2024-09-11T12:00:00.000Z',
      // @ts-expect-error unfinished because type is large
      paymentTransaction: {
        receiptNumber: 'receiptNumber',
        paymentReferenceNumber: 'paymentReferenceNumber',
        customerReferenceNumber: 'customerReferenceNumber',
        totalAmount: {
          amount: 123.45,
          displayAmount: '123.45',
          currency: 'AUD',
        },
        surchargeAmount: {
          amount: 12.34,
          currency: 'AUD',
          displayAmount: '12.34',
        },
        settlementDate: '2024-09-11T12:00:00.000Z',
      },
    }

    it('gets the correct details', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        formSubmissionPayment,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('uses the labels from the display detail definitions', () => {
      expectLabelsToMatchDefinitions(formSubmissionPayment)
    })
  })

  describe('Stripe', () => {
    it('gets the correct details', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        stripeFormSubmissionPayment,
        formatters,
      )
      expect(details).toMatchSnapshot()
    })

    it('uses the labels from the display detail definitions', () => {
      expectLabelsToMatchDefinitions(stripeFormSubmissionPayment)
    })

    it('uses the time the card was charged for the charged date time', () => {
      const paymentTransaction = stripeFormSubmissionPayment.paymentTransaction
      const checkoutSession = paymentTransaction?.checkoutSession
      if (!paymentTransaction || !checkoutSession?.payment_intent) {
        throw new Error('Expected Stripe checkoutSession')
      }
      const chargedCreated = checkoutSession.created + 60
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        {
          ...stripeFormSubmissionPayment,
          paymentTransaction: {
            ...paymentTransaction,
            checkoutSession: {
              ...checkoutSession,
              payment_intent: {
                ...checkoutSession.payment_intent,
                latest_charge: {
                  ...checkoutSession.payment_intent.latest_charge,
                  created: chargedCreated,
                },
              },
            },
          },
        },
        // Echo the date so the assertion can check the exact time used
        { ...formatters, formatDateTime: (value: string) => value },
      )
      const chargedValue = details?.paymentDisplayDetails.find(
        ({ key }) => key === 'STRIPE_CHARGED_DATE_TIME',
      )?.value
      expect(chargedValue).toBe(new Date(chargedCreated * 1000).toISOString())
    })

    it('omits optional details missing from the Checkout Session', () => {
      const paymentTransaction = stripeFormSubmissionPayment.paymentTransaction
      const checkoutSession = paymentTransaction?.checkoutSession
      if (!paymentTransaction || !checkoutSession) {
        throw new Error('Expected Stripe checkoutSession')
      }
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        {
          ...stripeFormSubmissionPayment,
          paymentTransaction: {
            ...paymentTransaction,
            checkoutSession: {
              ...checkoutSession,
              customer_details: null,
              payment_intent: {
                ...checkoutSession.payment_intent,
                latest_charge: {
                  ...checkoutSession.payment_intent.latest_charge,
                  payment_method_details: null,
                },
              },
            },
          },
        },
        formatters,
      )
      expect(details?.paymentDisplayDetails.map(({ key }) => key)).toEqual([
        'STRIPE_PAYMENT_INTENT_ID',
        'STRIPE_CHARGE_ID',
        'STRIPE_RECEIPT_NUMBER',
        'STRIPE_AMOUNT',
        'STRIPE_CREATED_DATE_TIME',
        'STRIPE_CHARGED_DATE_TIME',
      ])
    })

    it('returns undefined before the payment is completed', () => {
      const details = paymentService.getDisplayDetailsFromFormSubmissionPayment(
        {
          ...stripeFormSubmissionPayment,
          paymentTransaction: {
            redirectUrl: 'redirectUrl',
            integrationEnvironmentId: '1',
            checkoutSessionId: 'cs_test_123',
          },
        },
        formatters,
      )
      expect(details).toBeUndefined()
    })
  })
})

describe('getDisplayDetailDefinitions', () => {
  const paymentTypes: Array<SubmissionTypes.FormSubmissionPayment['type']> = [
    'CP_PAY',
    'BPOINT',
    'WESTPAC_QUICK_STREAM',
    'NSW_GOV_PAY',
    'STRIPE',
  ]

  it.each(paymentTypes)('gets the definitions for %s', (type) => {
    expect(paymentService.getDisplayDetailDefinitions(type)).toMatchSnapshot()
  })

  it('only uses keys prefixed with the payment type', () => {
    for (const type of paymentTypes) {
      const definitions = paymentService.getDisplayDetailDefinitions(type)
      expect(definitions.length).toBeGreaterThan(0)
      for (const { key } of definitions) {
        expect(key.startsWith(`${type}_`)).toBe(true)
      }
    }
  })

  it('gets the definitions for all payment types without duplicate keys', () => {
    const definitions = paymentService.getAllDisplayDetailDefinitions()
    const keys = definitions.map(({ key }) => key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(definitions).toHaveLength(
      paymentTypes.flatMap((type) =>
        paymentService.getDisplayDetailDefinitions(type),
      ).length,
    )
    for (const type of paymentTypes) {
      for (const definition of paymentService.getDisplayDetailDefinitions(
        type,
      )) {
        expect(definitions).toContainEqual(definition)
      }
    }
  })

  it('does not offer the Stripe Checkout Session ID', () => {
    expect(
      paymentService
        .getDisplayDetailDefinitions('STRIPE')
        .map(({ key }) => key),
    ).not.toContain('STRIPE_CHECKOUT_SESSION_ID')
  })
})

describe('getFailureDetailsFromFormSubmissionPayment', () => {
  it('returns nothing unless the payment failed', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'BPOINT',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'SUCCEEDED',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
      }),
    ).toEqual([])
  })

  it('returns the stored message and BPOINT response', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'BPOINT',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        message: 'The card was declined.',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
        // @ts-expect-error incomplete because type is large
        paymentTransaction: {
          ResponseText: 'Declined',
          ResponseCode: '1',
        },
      }),
    ).toEqual([
      { key: 'MESSAGE', label: 'Message', value: 'The card was declined.' },
      { key: 'BPOINT_RESPONSE_TEXT', label: 'Response', value: 'Declined' },
      { key: 'BPOINT_RESPONSE_CODE', label: 'Response Code', value: '1' },
    ])
  })

  it('returns the Westpac QuickStream response', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'WESTPAC_QUICK_STREAM',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
        // @ts-expect-error incomplete because type is large
        paymentTransaction: {
          responseDescription: 'Declined',
          responseCode: '05',
        },
      }),
    ).toEqual([
      {
        key: 'WESTPAC_QUICK_STREAM_RESPONSE_DESCRIPTION',
        label: 'Response',
        value: 'Declined',
      },
      {
        key: 'WESTPAC_QUICK_STREAM_RESPONSE_CODE',
        label: 'Response Code',
        value: '05',
      },
    ])
  })

  it('returns the CivicPlus Pay v1 error', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'CP_PAY',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
        // @ts-expect-error incomplete because type is large
        paymentTransaction: {
          errorMessage: 'Card declined',
          errorCode: 2001,
        },
      }),
    ).toEqual([
      {
        key: 'CP_PAY_ERROR_MESSAGE',
        label: 'Response',
        value: 'Card declined',
      },
      { key: 'CP_PAY_ERROR_CODE', label: 'Response Code', value: '2001' },
    ])
  })

  it('returns the CivicPlus Pay v2 error code', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'CP_PAY',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
        // @ts-expect-error incomplete because type is large
        paymentTransaction: {
          cpPayVersion: 'v2',
          result: {
            errorCode: 'CardDeclined',
          },
        },
      }),
    ).toEqual([
      {
        key: 'CP_PAY_ERROR_CODE',
        label: 'Response Code',
        value: 'CardDeclined',
      },
    ])
  })

  it('returns only the stored message for NSW Gov Pay', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'NSW_GOV_PAY',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        message: 'Payment Cancelled',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
      }),
    ).toEqual([
      { key: 'MESSAGE', label: 'Message', value: 'Payment Cancelled' },
    ])
  })
  it('returns only the stored message for Stripe', () => {
    expect(
      paymentService.getFailureDetailsFromFormSubmissionPayment({
        type: 'STRIPE',
        id: '1',
        createdAt: '2024-09-11T12:00:00.000Z',
        formId: 1,
        status: 'FAILED',
        message: 'Payment Cancelled',
        submissionId: '111111111111',
        updatedAt: '2024-09-11T12:00:00.000Z',
      }),
    ).toEqual([
      { key: 'MESSAGE', label: 'Message', value: 'Payment Cancelled' },
    ])
  })
})

describe('getFormStorePaymentFromFormSubmissionPayment', () => {
  describe('NSW Gov Pay', () => {
    it('returns status, payment reference and completion reference when completed', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'NSW_GOV_PAY',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'SUCCEEDED',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          paymentTransaction: {
            agencyCompletionPayment: {
              paymentCompletionReference: 'completion-ref',
              paymentReference: 'payment-ref',
              bankReference: 'bank-ref',
              paymentMethod: 'CARD',
              amount: 123.45,
              surcharge: 12.34,
              surchargeGst: 2.34,
              agencyTransactionId: 'agencyTransactionId',
            },
            integrationPrimaryAgencyId: '1',
            nswGovPayPaymentReference: 'nswGovPayPaymentReference',
            redirectUrl: 'redirectUrl',
          },
        })

      expect(formStorePayment).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'nswGovPayPaymentReference',
        providerReceiptNumber: 'completion-ref',
      })
    })

    it('returns status and payment reference when not completed', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'NSW_GOV_PAY',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'PENDING',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          paymentTransaction: {
            integrationPrimaryAgencyId: '1',
            nswGovPayPaymentReference: 'nswGovPayPaymentReference',
            redirectUrl: 'redirectUrl',
          },
        })

      expect(formStorePayment).toEqual({
        status: 'PENDING',
        providerTransactionId: 'nswGovPayPaymentReference',
      })
    })
  })

  describe('BPOINT', () => {
    it('returns status, transaction number and receipt number', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'BPOINT',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'SUCCEEDED',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          paymentTransaction: {
            Amount: 12345,
            AmountSurcharge: 1234,
            Action: 'PAYMENT',
            AmountOriginal: 12345,
            ReceiptNumber: 'receiptNumber',
            TxnNumber: 'txnNumber',
            BillerCode: 'billerCode',
            Crn1: 'crn1',
            Crn2: 'crn2',
            Crn3: 'crn3',
            // @ts-expect-error incomplete because type is large
            CardDetails: {
              MaskedCardNumber: 'creditCardMask',
            },
            ProcessedDateTime: '2024-09-11T12:00:00.000Z',
          },
        })

      expect(formStorePayment).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'txnNumber',
        providerReceiptNumber: 'receiptNumber',
      })
    })

    it('returns status only when transaction is missing', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'BPOINT',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'PENDING',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
        })

      expect(formStorePayment).toEqual({
        status: 'PENDING',
      })
    })
  })

  describe('CP Pay', () => {
    it('returns transaction id and order number for v1', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'CP_PAY',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'SUCCEEDED',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          // @ts-expect-error incomplete because type is large
          paymentTransaction: {
            cpPayVersion: 'v1',
            transactionId: 'v1-transaction-id',
            orderNumber: 'orderNumber',
            paymentTypeId: 1,
            lastFour: '1234',
            amount: 123.45,
            createdAt: '2024-09-11T12:00:00.000Z',
          },
        })

      expect(formStorePayment).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'v1-transaction-id',
        providerReceiptNumber: 'orderNumber',
      })
    })

    it('returns transaction id and external reference for v2', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'CP_PAY',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'FAILED',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          // @ts-expect-error incomplete because type is large
          paymentTransaction: {
            cpPayVersion: 'v2',
            result: {
              id: 'v2-transaction-id',
              externalReferenceId: 'externalReferenceId',
              paymentType: 'CreditDebitCard',
              lastFour: '1234',
              amount: 123.45,
              createdOnUtc: '2024-09-11T12:00:00.000Z',
            },
          },
        })

      expect(formStorePayment).toEqual({
        status: 'FAILED',
        providerTransactionId: 'v2-transaction-id',
        providerReceiptNumber: 'externalReferenceId',
      })
    })
  })

  describe('Westpac', () => {
    it('returns status, payment reference and receipt number', () => {
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          type: 'WESTPAC_QUICK_STREAM',
          id: '1',
          createdAt: '2024-09-11T12:00:00.000Z',
          formId: 1,
          status: 'SUCCEEDED',
          submissionId: '111111111111',
          updatedAt: '2024-09-11T12:00:00.000Z',
          // @ts-expect-error unfinished because type is large
          paymentTransaction: {
            receiptNumber: 'westpac-receipt',
            paymentReferenceNumber: 'paymentReferenceNumber',
            customerReferenceNumber: 'customerReferenceNumber',
            totalAmount: {
              amount: 123.45,
              displayAmount: '123.45',
              currency: 'AUD',
            },
            surchargeAmount: {
              amount: 12.34,
              currency: 'AUD',
              displayAmount: '12.34',
            },
            settlementDate: '2024-09-11T12:00:00.000Z',
          },
        })

      expect(formStorePayment).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'paymentReferenceNumber',
        providerReceiptNumber: 'westpac-receipt',
      })
    })
  })

  describe('Stripe', () => {
    it('returns status, payment intent id and receipt number when completed', () => {
      expect(
        paymentService.getFormStorePaymentFromFormSubmissionPayment(
          stripeFormSubmissionPayment,
        ),
      ).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'pi_test_123',
        providerReceiptNumber: '1234-5678',
      })
    })

    it('uses the charge id as the receipt number when Stripe has not sent a receipt', () => {
      const paymentTransaction = stripeFormSubmissionPayment.paymentTransaction
      const checkoutSession = paymentTransaction?.checkoutSession
      if (!paymentTransaction || !checkoutSession?.payment_intent) {
        throw new Error('Expected Stripe checkoutSession')
      }
      const formStorePayment =
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          ...stripeFormSubmissionPayment,
          paymentTransaction: {
            ...paymentTransaction,
            checkoutSession: {
              ...checkoutSession,
              payment_intent: {
                ...checkoutSession.payment_intent,
                latest_charge: {
                  ...checkoutSession.payment_intent.latest_charge,
                  receipt_number: null,
                },
              },
            },
          },
        })
      expect(formStorePayment).toEqual({
        status: 'SUCCEEDED',
        providerTransactionId: 'pi_test_123',
        providerReceiptNumber: 'ch_test_123',
      })
    })

    it('returns only the status and does not expose the checkout session id when not completed', () => {
      expect(
        paymentService.getFormStorePaymentFromFormSubmissionPayment({
          ...stripeFormSubmissionPayment,
          status: 'PENDING',
          paymentTransaction: {
            redirectUrl: 'redirectUrl',
            integrationEnvironmentId: '1',
            checkoutSessionId: 'cs_test_123',
          },
        }),
      ).toEqual({
        status: 'PENDING',
      })
    })
  })
})
