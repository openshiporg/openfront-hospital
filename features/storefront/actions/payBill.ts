'use server'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'

export async function lookupBillAction(paymentNumber: string, dateOfBirth: string) {
  const response = await keystoneClient<{ lookupPatientBill: { paymentToken: string | null; status: string; amountCents: number; currency: string; facilityName: string; facilityTimeZone: string; reference: string; paidAt: string | null; refundedAmountCents: number } }>(
    `query LookupPatientBill($paymentNumber:String!,$dateOfBirth:String!){lookupPatientBill(paymentNumber:$paymentNumber,dateOfBirth:$dateOfBirth){paymentToken status amountCents currency facilityName facilityTimeZone reference paidAt refundedAmountCents}}`,
    { paymentNumber, dateOfBirth },
  )
  return response.success ? response.data.lookupPatientBill : null
}

export async function beginBillPaymentAction(paymentToken: string) {
  const response = await keystoneClient<{ initiatePatientBillPayment: { clientSecret: string | null; amountCents: number; currency: string } }>(
    `mutation BeginBillPayment($paymentToken:String!){initiatePatientBillPayment(paymentToken:$paymentToken)}`,
    { paymentToken },
  )
  return response.success ? response.data.initiatePatientBillPayment : null
}

export async function recordPatientPaymentAction(data: Record<string, unknown>) {
  const response = await keystoneClient<{ recordPatientPayment: { id: string; status: string } }>(
    `mutation RecordOnlinePayment($data:PatientPaymentWorkflowInput!){recordPatientPayment(data:$data){id status}}`,
    { data },
  )
  return response.success ? response.data.recordPatientPayment : null
}

export async function issuePatientPaymentLinkAction(paymentId: string) {
  const response = await keystoneClient<{ initiatePatientBillPayment: { clientSecret: string | null; amountCents: number; currency: string } }>(
    `mutation IssuePaymentLink($paymentToken:String!){initiatePatientBillPayment(paymentToken:$paymentToken)}`,
    { paymentToken: paymentId },
  )
  return response.success ? response.data.initiatePatientBillPayment : null
}

export async function confirmBillPaymentAction(sessionId: string) {
  const response = await keystoneClient<{ confirmPatientBillPayment: { status: string; amountCents: number | null; currency: string | null; facilityName: string | null; reference: string | null } }>(
    `mutation ConfirmBillPayment($sessionId:String!){confirmPatientBillPayment(sessionId:$sessionId)}`,
    { sessionId },
  )
  return response.success ? response.data.confirmPatientBillPayment : null
}
