'use server'

import { revalidatePath } from 'next/cache'

import { keystoneClient } from '@/features/dashboard/lib/keystoneClient'
import { addCalendarDays, calendarDateInTimeZone, localDateTimeToUtc } from '@/features/keystone/mutations/scheduling/facilityTime'

type Block = { id: string; startsAt: string; endsAt: string; locationName?: string | null; provider?: { id: string } | null; facility?: { id: string; timeZone?: string | null } | null }

const WEEK_MS = 7 * 24 * 60 * 60_000
const blockFields = 'id startsAt endsAt locationName provider { id } facility { id timeZone }'

function localClock(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant)
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value)
  return { hour: part('hour'), minute: part('minute') }
}

/**
 * Patients can only request a time inside an "available" block, so open hours have to keep being added.
 * This repeats the most recent week of open hours for the next 1 to 8 weeks: same provider, place, weekday and
 * clock time in the facility's own time zone. New hours always start after the latest ones already there.
 */
export async function repeatOpenHours(weeksInput: number): Promise<{ success: true; created: number; through: string | null } | { success: false; error: string }> {
  const weeks = Math.trunc(Number(weeksInput))
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 8) return { success: false, error: 'Choose between 1 and 8 weeks.' }

  const latest = await keystoneClient<{ providerScheduleBlocks: Block[] }>(
    `query LatestOpenHours { providerScheduleBlocks(where: { blockType: { equals: "available" } }, orderBy: [{ endsAt: desc }], take: 1) { ${blockFields} } }`,
  )
  if (!latest.success) return { success: false, error: 'Open hours could not be loaded. Try again.' }
  const last = latest.data.providerScheduleBlocks?.[0]
  if (!last) return { success: false, error: 'There are no open hours to repeat yet. Add a block first.' }

  const lastEnd = new Date(last.endsAt)
  const windowStart = new Date(lastEnd.getTime() - WEEK_MS)
  // The API caps how much one request may read, so the template is one week of at most 100 blocks.
  const loaded = await keystoneClient<{ template: Block[] }>(
    `query OpenHoursToRepeat($template: ProviderScheduleBlockWhereInput!) {
      template: providerScheduleBlocks(where: $template, orderBy: [{ startsAt: asc }], take: 100) { ${blockFields} }
      templateCount: providerScheduleBlocksCount(where: $template)
    }`,
    { template: { blockType: { equals: 'available' }, endsAt: { gt: windowStart.toISOString(), lte: lastEnd.toISOString() } } },
  )
  if (!loaded.success) return { success: false, error: 'Open hours could not be loaded. Try again.' }
  const template = loaded.data.template || []
  if (Number((loaded.data as { templateCount?: number }).templateCount) > 100) return { success: false, error: 'The last week has more than 100 blocks. Add hours provider by provider instead.' }

  // Every new block starts after the latest open hours on the schedule, so nothing existing can be doubled.
  const taken: Array<{ providerId: string; start: number; end: number }> = []
  const creates: Array<Record<string, unknown>> = []
  let through = lastEnd
  for (let week = 1; week <= weeks; week += 1) {
    for (const block of template) {
      const timeZone = block.facility?.timeZone
      if (!block.provider?.id || !block.facility?.id || !timeZone) continue
      const start = new Date(block.startsAt)
      const duration = new Date(block.endsAt).getTime() - start.getTime()
      const clock = localClock(start, timeZone)
      let startsAt: Date
      try {
        // Same clock time on the same weekday, also across a daylight-saving change.
        startsAt = localDateTimeToUtc(addCalendarDays(calendarDateInTimeZone(start, timeZone), week * 7), clock.hour, clock.minute, timeZone)
      } catch {
        continue
      }
      const endsAt = new Date(startsAt.getTime() + duration)
      const overlaps = taken.some(item => item.providerId === block.provider?.id && item.start < endsAt.getTime() && item.end > startsAt.getTime())
      if (overlaps) continue
      taken.push({ providerId: block.provider.id, start: startsAt.getTime(), end: endsAt.getTime() })
      creates.push({
        provider: { connect: { id: block.provider.id } },
        facility: { connect: { id: block.facility.id } },
        blockType: 'available',
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        maxAppointments: 1,
        ...(block.locationName ? { locationName: block.locationName } : {}),
      })
      if (endsAt > through) through = endsAt
    }
  }
  if (creates.length > 400) return { success: false, error: 'That is more than 400 blocks at once. Choose fewer weeks.' }

  let created = 0
  for (let index = 0; index < creates.length; index += 20) {
    const response = await keystoneClient<{ createProviderScheduleBlocks: Array<{ id: string } | null> }>(
      `mutation RepeatOpenHours($data: [ProviderScheduleBlockCreateInput!]!) { createProviderScheduleBlocks(data: $data) { id } }`,
      { data: creates.slice(index, index + 20) },
    )
    if (!response.success) {
      revalidatePath('/dashboard/platform/schedules')
      return { success: false, error: created ? `Added ${created} blocks, then stopped: ${response.error}` : response.error }
    }
    created += (response.data.createProviderScheduleBlocks || []).filter(Boolean).length
  }
  revalidatePath('/dashboard/platform/schedules')
  return { success: true, created, through: created ? through.toISOString() : null }
}
