'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { beginBillPaymentAction, confirmBillPaymentAction, lookupBillAction } from '../../actions/payBill'
import { myBillAction } from '../../actions/account'

type Receipt = Awaited<ReturnType<typeof confirmBillPaymentAction>>

const money = (cents: number, currency: string) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency })

export function PayBillPage() {
  const params = useSearchParams()
  const [number, setNumber] = useState(params?.get('number') || '')
  const [dob, setDob] = useState('')
  const [bill, setBill] = useState<Awaited<ReturnType<typeof lookupBillAction>>>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const returnStatus = params?.get('status')
  const sessionId = params?.get('session_id') || ''
  const [receipt, setReceipt] = useState<Receipt>(null)
  const [confirming, setConfirming] = useState(returnStatus === 'success' && Boolean(sessionId))

  useEffect(() => {
    if (returnStatus !== 'success' || !sessionId) return
    let live = true
    confirmBillPaymentAction(sessionId).then(result => { if (live) { setReceipt(result); setConfirming(false) } }).catch(() => { if (live) setConfirming(false) })
    return () => { live = false }
  }, [returnStatus, sessionId])

  // Arriving from "Receipt" on the account: a signed-in patient sees their own paid bill straight away.
  const linkedNumber = params?.get('number') || ''
  useEffect(() => {
    if (!linkedNumber || returnStatus) return
    let live = true
    myBillAction(linkedNumber).then(mine => {
      if (!live || !mine || mine.status === 'pending') return
      setBill({ paymentToken: null, status: mine.status, amountCents: mine.amountCents, currency: mine.currency, facilityName: mine.facilityName, facilityTimeZone: mine.facilityTimeZone, reference: mine.paymentNumber.slice(0, 12).toUpperCase(), paidAt: mine.paidAt, refundedAmountCents: mine.refundedAmountCents })
    }).catch(() => {})
    return () => { live = false }
  }, [linkedNumber, returnStatus])

  if (returnStatus === 'success' && sessionId) {
    const paid = receipt?.status === 'succeeded'
    return <div className="sf-container" style={{ paddingBlock: '4rem', maxWidth: '42rem' }}>
      <h1 className="sf-display sf-display--page">{confirming ? 'Confirming your payment…' : paid ? 'Payment received' : 'Payment is processing'}</h1>
      {paid && receipt && <section style={{ marginTop: '1.5rem', display: 'grid', gap: '0.5rem' }}>
        <p>Thank you. {receipt.facilityName} has received your payment.</p>
        {receipt.amountCents != null && receipt.currency && <p>Amount paid: {(receipt.amountCents / 100).toLocaleString('en-US', { style: 'currency', currency: receipt.currency })}</p>}
        {receipt.reference && <p>Reference: {receipt.reference}. Keep it: with your date of birth it shows this receipt again on this page.</p>}
      </section>}
      {!confirming && !paid && <p style={{ marginTop: '1.5rem' }}>Your card payment has not settled yet. You do not need to pay again; the facility will see it as soon as it clears.</p>}
    </div>
  }

  async function lookup(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('')
    try { const result = await lookupBillAction(number, dob); setBill(result); if (!result) setMessage('We could not verify that balance. Check your details or contact the facility.') }
    finally { setBusy(false) }
  }
  async function pay() {
    if (!bill?.paymentToken) return
    setBusy(true)
    try { const result = await beginBillPaymentAction(bill.paymentToken); if (result?.clientSecret?.startsWith('https://')) window.location.assign(result.clientSecret); else setMessage('Online payment is not available for this balance right now.') }
    finally { setBusy(false) }
  }

  return <div className="sf-container" style={{ paddingBlock: '4rem', maxWidth: '42rem' }}>
    <h1 className="sf-display sf-display--page">Pay a bill</h1>
    <p style={{ marginTop: '.75rem' }}>Enter the payment number on your statement and your date of birth to view the balance. A bill you have already paid shows its receipt.</p>
    {returnStatus === 'cancelled' && <p role="status" className="sf-notice sf-notice--warn" style={{ marginTop: '1rem' }}>Payment was cancelled. Nothing was charged.</p>}
    <form onSubmit={lookup} className="sf-form" style={{ marginTop: '2rem' }}>
      <label className="sf-field"><span className="sf-label">Payment number</span><input className="sf-input" required autoComplete="off" value={number} onChange={event => setNumber(event.target.value)} /></label>
      <label className="sf-field"><span className="sf-label">Date of birth</span><input className="sf-input" required type="date" value={dob} onChange={event => setDob(event.target.value)} /></label>
      <div className="sf-form-actions"><button className="sf-pill sf-pill--primary" disabled={busy} type="submit">{busy ? 'Checking…' : 'Find balance'}</button></div>
    </form>
    {bill && !bill.paymentToken && <section className="sf-balance" aria-live="polite">
      <h2 className="sf-muted" style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>{bill.status === 'refunded' ? 'Refunded by' : 'Paid to'} {bill.facilityName}</h2>
      <p className="sf-balance__amount">{money(bill.amountCents, bill.currency)}</p>
      <p style={{ marginTop: '.5rem' }}>{bill.status === 'refunded'
        ? `This payment was refunded${bill.refundedAmountCents ? ` (${money(bill.refundedAmountCents, bill.currency)})` : ''}. Nothing is due.`
        : `Paid in full${bill.paidAt ? ` on ${new Date(bill.paidAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: bill.facilityTimeZone || 'UTC' })}` : ''}. Nothing is due.`}</p>
      <p className="sf-muted" style={{ marginTop: '.25rem', fontSize: 'var(--text-sm)' }}>Reference: {bill.reference}</p>
    </section>}
    {bill?.paymentToken && <section className="sf-balance" aria-live="polite">
      <h2 className="sf-muted" style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>Balance due to {bill.facilityName}</h2>
      <p className="sf-balance__amount">{money(bill.amountCents, bill.currency)}</p>
      <div className="sf-form-actions" style={{ marginTop: '1rem' }}><button className="sf-pill sf-pill--primary" disabled={busy} onClick={pay}>{busy ? 'Opening card payment…' : 'Pay with card'}</button></div>
    </section>}
    {message && <p role="status" className="sf-notice sf-notice--warn" style={{ marginTop: '1rem' }}>{message}</p>}
  </div>
}
