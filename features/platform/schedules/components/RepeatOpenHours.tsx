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
  const [result, setResult] = useState<{ tone: 'ok' | 'bad' | 'idle'; text: string } | null>(null)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <label className="w-36">
          <span className="sr-only">How many weeks to add</span>
          <OptionSelect name="weeks" value={weeks} onChange={event => setWeeks(event.target.value)} className={fieldClass}>
            <option value="1">Next week</option>
            <option value="2">Next 2 weeks</option>
            <option value="4">Next 4 weeks</option>
            <option value="8">Next 8 weeks</option>
          </OptionSelect>
        </label>
        <Pill disabled={pending} onClick={() => start(async () => {
          setResult(null)
          const response = await repeatOpenHours(Number(weeks))
          if (!response.success) setResult({ tone: 'bad', text: response.error })
          else if (!response.created) setResult({ tone: 'idle', text: 'Nothing was added. Add a block by hand instead.' })
          else setResult({ tone: 'ok', text: `Added ${response.created} block${response.created === 1 ? '' : 's'} of open hours.` })
          router.refresh()
        })}>
          {pending && <Loader2 aria-hidden className="size-3.5 animate-spin" />}Repeat last week&apos;s hours
        </Pill>
      </div>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
    </div>
  )
}
