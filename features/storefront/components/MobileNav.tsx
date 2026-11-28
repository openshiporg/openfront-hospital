'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef } from 'react'

/** Phone menu: a full-height sheet under the header. Closes on a link tap, on Escape and when the page changes. */
export function MobileNav({ phone, phoneHref }: { phone: string; phoneHref: string }) {
  const details = useRef<HTMLDetailsElement>(null)
  const close = () => { if (details.current) details.current.open = false }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const arrow = <ArrowRight aria-hidden="true" className="sf-arrow" />
  return (
    <details className="sf-mobile-nav" ref={details}>
      <summary aria-label="Menu"><span className="sf-mobile-nav__lines" /></summary>
      <nav className="sf-mobile-nav__panel" aria-label="Mobile patient navigation" onClick={event => { if ((event.target as HTMLElement).closest('a')) close() }}>
        <Link href="/">Home {arrow}</Link>
        <Link href="/care">Care services {arrow}</Link>
        <Link href="/providers">Care team {arrow}</Link>
        <Link href="/locations">Locations {arrow}</Link>
        <Link href="/book">Request a visit {arrow}</Link>
        <Link href="/visit">Check or cancel a visit {arrow}</Link>
        <Link href="/pay">Pay a bill {arrow}</Link>
        <Link href="/account">Your account {arrow}</Link>
        {phoneHref && <a href={phoneHref}>Call {phone} {arrow}</a>}
      </nav>
    </details>
  )
}
