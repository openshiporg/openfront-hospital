import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EmergencyNotice, StorefrontShell } from '@/features/storefront/components/StorefrontShell'
import { careServiceLines } from '@/features/storefront/lib/careServices'
import { getAvailableAppointmentDays, getAvailableAppointmentSlots, getBookableAppointmentTypes, type AvailableAppointmentDay } from '@/features/storefront/lib/data/booking'
import { BookingWorkspace } from './BookingWorkspace'
import { facilityToday, publicBookingDateError } from '@/features/storefront/lib/facilityTime'
import { getHospitalBranding } from '@/features/storefront/lib/data/branding'

export async function AppointmentTypeBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ date?: string | string[]; providerId?: string | string[]; facilityId?: string | string[] }>
}) {
  const [{ slug }, resolvedSearchParams] = await Promise.all([params, searchParams])
  const [profile, appointmentTypes] = await Promise.all([getHospitalBranding(), getBookableAppointmentTypes()])
  const appointmentType = appointmentTypes.find((type) => type.slug === slug)

  if (!appointmentType) notFound()

  const line = careServiceLines([appointmentType])[0]
  const selectedProvider = resolvedSearchParams.providerId === undefined ? appointmentType.providers[0] : appointmentType.providers.find(item => item.id === resolvedSearchParams.providerId)
  const selectedFacility = resolvedSearchParams.facilityId === undefined ? selectedProvider?.facilities[0] : selectedProvider?.facilities.find(item => item.id === resolvedSearchParams.facilityId)
  // The page opens on the first day that has open times in the next two weeks, so a patient never lands on an empty day.
  // A date in the link (?date=) is honoured as given.
  const timeZone = selectedFacility?.timeZone || 'UTC'
  const linkedDate = resolvedSearchParams.date
  const from = typeof linkedDate === 'string' && !publicBookingDateError(linkedDate, timeZone) ? linkedDate : facilityToday(timeZone)
  let initialError = linkedDate === undefined ? null : publicBookingDateError(linkedDate, timeZone)
  if (!selectedProvider || !selectedFacility) initialError = 'Select a valid provider and location. The requested location was not substituted.'
  let days: AvailableAppointmentDay[] = []
  let slots: Awaited<ReturnType<typeof getAvailableAppointmentSlots>> = []
  let selectedDate = from
  if (!initialError && selectedProvider && selectedFacility) {
    try {
      days = await getAvailableAppointmentDays(appointmentType.id, selectedProvider.id, selectedFacility.id, from)
      selectedDate = linkedDate === undefined ? (days.find(day => day.openTimes > 0)?.date || from) : from
      if (days.find(day => day.date === selectedDate)?.openTimes !== 0) slots = await getAvailableAppointmentSlots(appointmentType.id, selectedProvider.id, selectedFacility.id, selectedDate)
      if (!days.some(day => day.openTimes > 0)) initialError = 'No open times in these two weeks. Try the next two weeks, another clinician or another location.'
      else if (!slots.length) initialError = 'No open times on this day. Pick a day with open times.'
    } catch { initialError = 'Times could not be checked. Try again or contact scheduling.' }
  }

  return (
    <StorefrontShell profile={profile} current="book" bookingBar={false}>
      <div className="sf-container sf-work">
        <aside className="sf-work__rail sf-reveal">
          <Link className="sf-back" href="/book"><span aria-hidden="true">←</span> All visits</Link>
          <div className="sf-ticket">
            {line && <p className="sf-ticket__line">{line.title}</p>}
            <h1 className="sf-ticket__title">{appointmentType.name}</h1>
            {appointmentType.description && <p className="sf-ticket__desc">{appointmentType.description}</p>}
            <dl className="sf-dl">
              <div><dt>Duration</dt><dd>{appointmentType.durationMinutes} min</dd></div>
              <div><dt>Clinicians</dt><dd>{appointmentType.providers.length}</dd></div>
            </dl>
          </div>
          <EmergencyNotice />
        </aside>

        <BookingWorkspace appointmentType={appointmentType} brandName={profile.name} initialProviderId={selectedProvider?.id || ''} initialFacilityId={selectedFacility?.id || ''} initialDate={selectedDate} initialSlots={slots} initialDays={days} initialFrom={from} initialError={initialError} />
      </div>
    </StorefrontShell>
  )
}
