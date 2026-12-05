import { graphql, list } from '@keystone-6/core'
import { integer, relationship, select, text, timestamp, virtual } from '@keystone-6/core/fields'
import { denyAccess, isSignedIn, permissions, rules } from '../access'
import { trackingFields } from './trackingFields'

export const PatientPayment = list({
  db: { extendPrismaSchema(schema) { return schema
    .replace(/facility\s+Facility\?/, 'facility Facility').replace(/facilityId\s+String\?/, 'facilityId String')
    .replace(/patient\s+Patient\?/, 'patient Patient').replace(/patientId\s+String\?/, 'patientId String')
    .replace(/paymentProviderId\s+String\s+@default\(""\)/, 'paymentProviderId String?')
    .replace(/providerPaymentId\s+String\s+@default\(""\)/, 'providerPaymentId String? @unique') } },
  access: { operation: { query: isSignedIn, create: denyAccess, update: denyAccess, delete: denyAccess }, filter: { query: rules.canReadBillingRecords } },
  graphql: { omit: { create: true, update: true, delete: true } },
  ui: { labelField: 'paymentNumber', hideCreate: true, hideDelete: true, listView: { initialColumns: ['paymentNumber', 'status', 'amount', 'method', 'patient', 'facility'] } },
  fields: {
    paymentNumber: text({ isIndexed: 'unique', validation: { isRequired: true } }),
    status: select({ type: 'string', options: [
      { label: 'Pending', value: 'pending' }, { label: 'Succeeded', value: 'succeeded' }, { label: 'Refunded', value: 'refunded' },
      { label: 'Failed', value: 'failed' }, { label: 'Cancelled', value: 'cancelled' },
    ], defaultValue: 'pending', validation: { isRequired: true } }),
    transitionVersion: integer({ defaultValue: 1, validation: { isRequired: true, min: 1 } }),
    operationKeyHash: text({ isIndexed: 'unique', access: { read: permissions.canAccessAllClinicalData }, validation: { isRequired: true } }),
    requestHash: text({ access: { read: permissions.canAccessAllClinicalData }, validation: { isRequired: true } }),
    actorReference: text({ access: { read: permissions.canReadAuditMetadata }, validation: { isRequired: true } }),
    facility: relationship({ ref: 'Facility' }), patient: relationship({ ref: 'Patient' }), claim: relationship({ ref: 'InsuranceClaim' }), installation: relationship({ ref: 'IntegrationInstallation' }), paymentProviderId: text({ access: { read: permissions.canManageBilling } }),
    amount: virtual({
      access: { read: permissions.canManageBilling },
      field: graphql.field({ type: graphql.String, resolve: item => new Intl.NumberFormat('en-US', { style: 'currency', currency: String(item.currency || 'USD') }).format(Number(item.amountCents || 0) / 100) }),
    }),
    amountCents: integer({ validation: { isRequired: true, min: 1 }, access: { read: permissions.canManageBilling }, ui: { itemView: { fieldMode: 'hidden' }, listView: { fieldMode: 'hidden' } } }),
    refundedAmountCents: integer({ defaultValue: 0, validation: { isRequired: true, min: 0 }, access: { read: permissions.canManageBilling } }),
    currency: text({ defaultValue: 'USD', validation: { isRequired: true } }),
    method: select({ type: 'string', options: [
      { label: 'Cash', value: 'cash' }, { label: 'Check', value: 'check' },
      { label: 'External card', value: 'card_external' }, { label: 'External bank', value: 'bank_external' }, { label: 'Online card', value: 'card_online' },
    ], validation: { isRequired: true } }),
    externalReference: text({ isIndexed: true, access: { read: permissions.canManageBilling } }),
    providerPaymentId: text({ access: { read: permissions.canManageBilling } }),
    receivedAt: timestamp(), failedAt: timestamp(), ...trackingFields,
  },
})
