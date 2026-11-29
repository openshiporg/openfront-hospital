'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'

import { Notice, Pill, fieldClass } from '@/features/platform/components/ward'
import { OptionSelect } from '@/features/platform/components/OptionSelect'
import { repeatOpenHours } from '../actions/extend'

/** One press adds the coming weeks of open hours, copied from the latest week on the schedule. */
export function RepeatOpenHours() {
  const router = useRouter()
  const [weeks, setWeeks] = useState('4')
  const [pending, start] = useTransition()
  const [asking, setAsking] = useState(false)
  const label = weeks === '1' ? 'next week' : `next ${weeks} weeks`
  const [result, setResult] = useState<{ tone: 'ok' | 'bad' | 'idle'; text: string } | null>(null)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label className="w-36">
          <span className="sr-only">How many weeks to add</span>
          <OptionSelect name="weeks" value={weeks} onChange={event => { setWeeks(event.target.value); setAsking(false) }} className={fieldClass}>
            <option value="1">Next week</option>
            <option value="2">Next 2 weeks</option>
            <option value="4">Next 4 weeks</option>
            <option value="8">Next 8 weeks</option>
          </OptionSelect>
        </label>
        {!asking && <Pill disabled={pending} onClick={() => { setResult(null); setAsking(true) }}>
          {pending && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Repeat last week&apos;s hours
        </Pill>}
      </div>
      {asking && <div role="group" aria-label="Confirm adding open hours" className="flex min-w-0 flex-col gap-2 rounded-[4px] border p-3">
        <p className="text-sm">Add open hours for the {label}? Patients can book these times as soon as they are added.</p>
        <div className="flex flex-wrap gap-2">
          <Pill variant="primary" onClick={() => { setAsking(false); start(async () => {
            const response = await repeatOpenHours(Number(weeks))
            if (!response.success) setResult({ tone: 'bad', text: response.error })
            else if (!response.created) setResult({ tone: 'idle', text: 'Nothing was added. Add a block by hand instead.' })
            else setResult({ tone: 'ok', text: `Added ${response.created} block${response.created === 1 ? '' : 's'} of open hours.` })
            router.refresh()
          }) }}>Add hours</Pill>
          <Pill variant="plain" onClick={() => setAsking(false)}>Cancel</Pill>
        </div>
      </div>}
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
    </div>
  )
}
