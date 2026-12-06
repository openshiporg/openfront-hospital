import assert from 'node:assert/strict'
import test from 'node:test'

import getAvailableAppointmentSlots, { getAvailableAppointmentDays } from './getAvailableAppointmentSlots'
import { addCalendarDays, calendarDateInTimeZone, localDateTimeToUtc } from '../scheduling/facilityTime'

const timeZone = 'America/Los_Angeles'
const today = calendarDateInTimeZone(new Date(), timeZone)
const day = (offset: number) => addCalendarDays(today, offset)
const at = (date: string, hour: number, minute = 0) => localDateTimeToUtc(date, hour, minute, timeZone)

/** A practice with one clinician: open 9 to 11 on day 2 and day 5, one booked visit at 9:00 on day 2, day 5 blocked 10 to 11. */
function practice() {
  const blocks = [
    { id: 'a', providerId: 'p', facilityId: 'f', facility: { id: 'f', name: 'Downtown' }, blockType: 'available', startsAt: at(day(2), 9), endsAt: at(day(2), 11) },
    { id: 'b', providerId: 'p', facilityId: 'f', facility: { id: 'f', name: 'Downtown' }, blockType: 'available', startsAt: at(day(5), 9), endsAt: at(day(5), 11) },
    { id: 'c', providerId: 'p', facilityId: 'f', facility: { id: 'f', name: 'Downtown' }, blockType: 'unavailable', startsAt: at(day(5), 10), endsAt: at(day(5), 11) },
  ]
  const appointments = [{ id: 'x', providerId: 'p', startsAt: at(day(2), 9), endsAt: at(day(2), 9, 30), appointmentType: { bufferBeforeMinutes: 0, bufferAfterMinutes: 0 } }]
  const overlapping = (rows: any[], where: any) => rows.filter(row => row.startsAt < where.startsAt.lt && row.endsAt > where.endsAt.gt)
  const prisma = {
    facility: { findFirst: async ({ where }: any) => where.id === 'f' ? { id: 'f', name: 'Downtown', timeZone } : null },
    appointmentType: { findFirst: async () => ({ id: 't', name: 'Follow-up Visit', durationMinutes: 30, bufferBeforeMinutes: 0, bufferAfterMinutes: 0 }) },
    provider: { findMany: async () => [{ id: 'p', firstName: 'Maya', lastName: 'Patel', credentials: 'MD' }] },
    providerScheduleBlock: { findMany: async ({ where }: any) => overlapping(blocks, where) },
    appointment: { findMany: async ({ where }: any) => overlapping(appointments, where) },
  }
  return () => ({ sudo: () => ({ prisma }) }) as any
}
const args = { appointmentTypeId: 't', providerId: 'p', facilityId: 'f' }

test('the two-week strip lists every day and counts exactly the times the day view offers', async () => {
  const context = practice()
  const days = await getAvailableAppointmentDays(null, { ...args, from: today }, context())
  assert.equal(days.length, 14)
  assert.deepEqual(days.map(item => item.date), Array.from({ length: 14 }, (_, offset) => day(offset)))
  for (const item of days) {
    const slots = await getAvailableAppointmentSlots(null, { ...args, date: item.date }, context()) as any[]
    assert.equal(item.openTimes, slots.length, `count for ${item.date}`)
    assert.equal(item.firstStartsAt, slots[0]?.startsAt ?? null)
  }
  // Times start every 15 minutes. Day 2: 9:00 and 9:15 collide with the booked 9:00 visit, leaving 9:30 through 10:30 (5).
  // Day 5: time off from 10:00 leaves 9:00, 9:15 and 9:30 (3).
  assert.equal(days[2].openTimes, 5)
  assert.equal(days[2].firstStartsAt, at(day(2), 9, 30).toISOString())
  assert.equal(days[5].openTimes, 3)
  assert.equal(days.filter(item => item.openTimes > 0).length, 2)
})

test('the strip is bounded: at most 14 days, never the past, shortened at the booking horizon', async () => {
  const context = practice()
  await assert.rejects(() => getAvailableAppointmentDays(null, { ...args, from: today, days: 15 }, context()), /days must be from 1 to 14/)
  await assert.rejects(() => getAvailableAppointmentDays(null, { ...args, from: today, days: 0 }, context()), /days must be from 1 to 14/)
  await assert.rejects(() => getAvailableAppointmentDays(null, { ...args, from: day(-1) }, context()), /past/)
  await assert.rejects(() => getAvailableAppointmentDays(null, { ...args, from: day(181) }, context()), /180 days/)
  const atHorizon = await getAvailableAppointmentDays(null, { ...args, from: day(178) }, context())
  assert.deepEqual(atHorizon.map(item => item.date), [day(178), day(179), day(180)])
  assert.deepEqual(await getAvailableAppointmentDays(null, { ...args, facilityId: 'closed', from: today }, context()), [])
  assert.equal((await getAvailableAppointmentDays(null, { ...args, from: day(2), days: 1 }, context())).length, 1)
})
