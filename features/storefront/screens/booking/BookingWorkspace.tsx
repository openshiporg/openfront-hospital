'use client'
import { useRef, useState } from 'react'
import { loadAppointmentDays } from '@/features/storefront/actions/booking'
import type { AvailableAppointmentDay, AvailableAppointmentSlot, BookableAppointmentType } from '@/features/storefront/lib/data/booking'
import { calendarDayParts, facilityToday, formatCalendarDate, formatTimeZoneLabel, publicBookingDateError, publicBookingDateRange, shiftCalendarDate } from '@/features/storefront/lib/facilityTime'
import { AppointmentRequestForm } from './AppointmentRequestForm'

const STRIP_DAYS = 14

export function BookingWorkspace({ appointmentType, brandName, initialProviderId, initialFacilityId, initialDate, initialSlots, initialDays, initialFrom, initialError }: {
  appointmentType: BookableAppointmentType; brandName: string; initialProviderId: string; initialFacilityId: string;
  initialDate: string; initialSlots: AvailableAppointmentSlot[]; initialDays: AvailableAppointmentDay[]; initialFrom: string; initialError?: string | null;
}) {
  const [providerId, setProviderId] = useState(initialProviderId)
  const [facilityId, setFacilityId] = useState(initialFacilityId)
  const [date, setDate] = useState(initialDate)
  const [from, setFrom] = useState(initialFrom)
  const [days, setDays] = useState(initialDays)
  const [slots, setSlots] = useState(initialSlots)
  const [error, setError] = useState(initialError || '')
  const [pending, setPending] = useState(false)
  const [requestPending, setRequestPending] = useState(false)
  const [revision, setRevision] = useState(0)
  const [received, setReceived] = useState(false)
  const generation = useRef(0)
  const provider = appointmentType.providers.find(item => item.id === providerId)
  const facility = provider?.facilities.find(item => item.id === facilityId)
  const timeZone = facility?.timeZone || 'UTC'
  const range = publicBookingDateRange(timeZone)
  const today = facilityToday(timeZone)

  // One round trip answers "which days are open" and "what times on this day". Without a day, the first open day is shown.
  const load = async (next: { providerId: string; facilityId: string; from: string; date?: string; timesOnly?: boolean }) => {
    const current = ++generation.current
    const nextProvider = appointmentType.providers.find(item => item.id === next.providerId)
    const nextFacility = nextProvider?.facilities.find(item => item.id === next.facilityId)
    setSlots([]); setRevision(value => value + 1)
    if (!nextProvider || !nextFacility) { setDays([]); setPending(false); setError('Choose a clinician and a location to see open times.'); return }
    setPending(true); setError('')
    try {
      const response = await loadAppointmentDays({ appointmentTypeId: appointmentType.id, ...next })
      if (current !== generation.current) return
      if (!response.success) { setError(response.error); return }
      const shown = response.days || days
      if (response.days) setDays(response.days)
      setDate(response.date); setSlots(response.slots)
      if (!shown.some(day => day.openTimes > 0)) setError('No open times in these two weeks. Try the next two weeks, another clinician or another location.')
      else if (!response.slots.length) setError('No open times on this day. Pick a day with open times.')
    } catch { if (current === generation.current) setError('Times could not be checked. Your patient details stay here. Try again or contact scheduling.') }
    finally { if (current === generation.current) setPending(false) }
  }
  const busy = pending || requestPending
  const canGoBack = from > today
  const nextFrom = shiftCalendarDate(from, STRIP_DAYS)
  const canGoForward = nextFrom <= range.max

  return <section className="sf-panel sf-reveal" aria-labelledby="availability-heading">
    {!received && <>
    <ol className="sf-stepper" aria-label="Request steps">
      <li data-state="done"><span>✓</span>Visit</li>
      <li data-state="current" aria-current="step"><span>2</span>Time</li>
      <li><span>3</span>Details</li>
    </ol>
    <h2 id="availability-heading" className="sf-step-title"><span className="sf-mono">02</span>Clinician, place and day</h2>
    <fieldset className="sf-fieldset sf-grid-2" disabled={requestPending}>
      <legend className="sf-sr">Clinician and location</legend>
      <label className="sf-field"><span className="sf-label">Clinician</span><select className="sf-select" required value={providerId} onChange={event => {
        const next = appointmentType.providers.find(item => item.id === event.target.value)
        // A clinician who works in one place needs no second choice; the chosen place is kept when they work there too.
        const nextFacilityId = next?.facilities.some(item => item.id === facilityId) ? facilityId : next?.facilities.length === 1 ? next.facilities[0].id : ''
        setProviderId(event.target.value); setFacilityId(nextFacilityId)
        void load({ providerId: event.target.value, facilityId: nextFacilityId, from })
      }}><option value="">Select clinician</option>{appointmentType.providers.map(item => <option key={item.id} value={item.id}>{item.displayName}</option>)}</select></label>
      <label className="sf-field"><span className="sf-label">Location</span><select className="sf-select" required value={facilityId} onChange={event => { setFacilityId(event.target.value); void load({ providerId, facilityId: event.target.value, from }) }}><option value="">Select location</option>{provider?.facilities.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    </fieldset>

    {days.length > 0 && <div className="sf-days" role="group" aria-label="Day" aria-busy={pending}>
      <div className="sf-days__strip">
        {days.map(day => {
          const parts = calendarDayParts(day.date)
          const open = day.openTimes > 0
          return <button key={day.date} type="button" className={`sf-day ${day.date === date ? 'sf-day--active' : ''}`} disabled={busy || !open} aria-pressed={day.date === date}
            aria-label={`${formatCalendarDate(day.date)}, ${open ? `${day.openTimes} open ${day.openTimes === 1 ? 'time' : 'times'}` : 'no open times'}`}
            onClick={() => { if (day.date !== date) { setDate(day.date); void load({ providerId, facilityId, from, date: day.date, timesOnly: true }) } }}>
            <span className="sf-day__weekday">{day.date === today ? 'Today' : parts.weekday}</span>
            <span className="sf-day__date">{parts.day}</span>
            <span className="sf-day__count">{open ? `${day.openTimes} open` : 'No times'}</span>
          </button>
        })}
      </div>
    </div>}

    <div className="sf-form-actions sf-days__nav">
      <div className="sf-track sf-track--wrap">
        <button type="button" className="sf-pill" disabled={busy || !canGoBack} onClick={() => { const earlier = shiftCalendarDate(from, -STRIP_DAYS) < today ? today : shiftCalendarDate(from, -STRIP_DAYS); setFrom(earlier); void load({ providerId, facilityId, from: earlier }) }}>Earlier</button>
        <button type="button" className="sf-pill" disabled={busy || !canGoForward} onClick={() => { setFrom(nextFrom); void load({ providerId, facilityId, from: nextFrom }) }}>Later</button>
        <label className="sf-days__jump"><span className="sf-sr">Go to a date</span><input className="sf-input" type="date" min={range.min} max={range.max} value={date} disabled={busy} onChange={event => {
          const value = event.target.value
          if (publicBookingDateError(value, timeZone)) return
          setFrom(value); setDate(value); void load({ providerId, facilityId, from: value, date: value })
        }} /></label>
      </div>
      <span className="sf-hint" aria-live="polite">{pending ? 'Checking open times…' : `Times in ${facility?.timeZone ? formatTimeZoneLabel(facility.timeZone) : 'the location’s time zone'}`}</span>
    </div>

    {error && <p role="alert" className="sf-notice sf-notice--warn"><span aria-hidden="true" className="sf-dot sf-dot--warn" /><span>{error}</span></p>}
    {slots.length > 0 && <p className="sf-eyebrow">{formatCalendarDate(date)} · {slots.length} {slots.length === 1 ? 'time' : 'times'}</p>}
    </>}
    <AppointmentRequestForm appointmentType={appointmentType} providerId={providerId} facilityId={facilityId} slots={slots} brandName={brandName} availabilityRevision={revision} loading={pending} onPendingChange={setRequestPending} onReceived={setReceived} />
  </section>
}
