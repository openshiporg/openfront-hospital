'use server'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import type { AppointmentRequestInput } from '@/features/storefront/lib/data/booking'

export async function requestAppointmentAction(input: AppointmentRequestInput) {
  const mutation = `
    mutation RequestAppointment(
      $appointmentTypeId: ID!
      $providerId: ID!
      $facilityId: ID!
      $startsAt: String!
      $patient: PatientAppointmentRequestInput!
      $reasonForVisit: String
      $preferredContactMethod: String
      $consent: WorkflowConsentInput!
    ) {
      requestAppointment(
        appointmentTypeId: $appointmentTypeId
        providerId: $providerId
        facilityId: $facilityId
        startsAt: $startsAt
        patient: $patient
        reasonForVisit: $reasonForVisit
        preferredContactMethod: $preferredContactMethod
        consent: $consent
      ) {
        id
        appointmentNumber
        status
        startsAt
        endsAt
        patient { id displayName }
        provider { id displayName specialty }
        appointmentType { id name durationMinutes }
        intakeForms { id accessCode status }
      }
    }
  `

  return keystoneClient<{ requestAppointment: any }>(mutation, input)
}

export async function loadAppointmentAvailability(input: { appointmentTypeId: string; providerId: string; facilityId: string; date: string }) {
  const { getAvailableAppointmentSlots } = await import('@/features/storefront/lib/data/booking')
  try { return { success: true as const, slots: await getAvailableAppointmentSlots(input.appointmentTypeId, input.providerId, input.facilityId, input.date) } }
  catch { return { success: false as const, error: 'Times could not be checked. Your patient details are retained. Try checking availability again or contact scheduling.' } }
}

/** The two-week strip and the open times of one day in a single round trip. With no `date`, the first day that has
 * open times is chosen, so the patient starts on a day they can actually book. */
export async function loadAppointmentDays(input: { appointmentTypeId: string; providerId: string; facilityId: string; from: string; date?: string; timesOnly?: boolean }) {
  const { getAvailableAppointmentDays, getAvailableAppointmentSlots } = await import('@/features/storefront/lib/data/booking')
  try {
    // Picking a day inside the two weeks already shown needs only that day's times.
    if (input.timesOnly && input.date) return { success: true as const, days: null, date: input.date, slots: await getAvailableAppointmentSlots(input.appointmentTypeId, input.providerId, input.facilityId, input.date) }
    const days = await getAvailableAppointmentDays(input.appointmentTypeId, input.providerId, input.facilityId, input.from)
    const date = input.date || days.find(day => day.openTimes > 0)?.date || input.from
    const listed = days.find(day => day.date === date)
    const slots = listed && listed.openTimes === 0 ? [] : await getAvailableAppointmentSlots(input.appointmentTypeId, input.providerId, input.facilityId, date)
    return { success: true as const, days, date, slots }
  } catch { return { success: false as const, error: 'Times could not be checked. Your patient details are retained. Try again or contact scheduling.' } }
}
