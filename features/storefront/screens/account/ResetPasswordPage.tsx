'use client'

import Link from 'next/link'
import { useActionState, useEffect, useState } from 'react'

import { resetPassword } from '@/features/dashboard/actions'
import { passwordResetLinkState, type PasswordResetLinkState } from '@/features/dashboard/screens/ResetPage/resetLinkState'

type State = { message: string | null; success: string | null; email: string; step: 'request' | 'reset' }
const initial: State = { message: null, success: null, email: '', step: 'request' }

// The same reset the staff sign-in uses (single-use emailed link, 30 minutes), on the patient site. The link's token
// is in the URL fragment, so it never reaches the server logs; it is read here and removed from the address bar.
export function ResetPasswordPage({ emailAvailable, supportPhone, supportPhoneHref }: { emailAvailable: boolean; supportPhone: string; supportPhoneHref: string }) {
  const [link, setLink] = useState<PasswordResetLinkState>({ mode: 'request', token: null })
  useEffect(() => {
    // Also when the emailed link is opened in the tab that asked for it: only the fragment changes, the page does not reload.
    const read = () => {
      if (!window.location.hash) return
      setLink(passwordResetLinkState(window.location.hash))
      window.history.replaceState(null, '', window.location.pathname)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const mode = link.mode === 'reset' ? 'reset' : 'request'
  const [state, submit, pending] = useActionState(async (_previous: State, form: FormData): Promise<State> => {
    const email = String(form.get('email') || '')
    if (mode === 'reset' && link.token) form.set('token', link.token)
    try {
      const result = await resetPassword({ message: null, success: null, formData: { email } }, form, mode)
      const failed = 'message' in result && result.message
      // Patient wording: the shared action's own messages tell staff to ask an administrator.
      return { message: failed ? (mode === 'reset' ? 'This link has expired or was already used, or the email does not match. Request a new link.' : 'We could not send the email. Try again in a few minutes.') : null, success: ('success' in result ? result.success : null) ?? null, email, step: mode }
    } catch {
      return { message: 'We could not reach the server. Check your connection and try again.', success: null, email, step: mode }
    }
  }, initial)
  // A result from the request step must not hide the new-password form once the link is opened.
  const current = state.step === mode
  const done = current && Boolean(state.success)
  const call = supportPhoneHref ? <> Or call <a className="sf-text-link" href={supportPhoneHref}>{supportPhone}</a>.</> : null

  return <div className="sf-container" style={{ paddingBlock: '4rem', maxWidth: '34rem' }}>
    <h1 className="sf-display sf-display--page">{mode === 'reset' ? 'Choose a new password' : 'Reset your password'}</h1>
    {!done && <p style={{ marginTop: '.75rem' }}>{mode === 'reset' ? 'Enter your account email and a new password.' : emailAvailable ? 'Enter your account email. We will send a link to choose a new password.' : <>Password reset by email is not available right now.{call}</>}</p>}
    {link.mode === 'invalid' && !done && <p role="alert" className="sf-notice sf-notice--error" style={{ marginTop: '1.5rem' }}>This reset link is incomplete or has expired. Request a new one below.</p>}
    {done ? <p role="status" className="sf-notice sf-notice--success" style={{ marginTop: '1.5rem' }}>{mode === 'reset' ? 'Your password is changed. You can sign in now.' : 'If an account uses that email, a reset link is on its way. It works for 30 minutes.'}</p>
      : (mode === 'reset' || emailAvailable) && <form action={submit} className="sf-form" style={{ marginTop: '2rem' }}>
        <label className="sf-field"><span className="sf-label">Email</span><input className="sf-input" name="email" type="email" required autoComplete="email" defaultValue={state.email} /></label>
        {mode === 'reset' && <label className="sf-field"><span className="sf-label">New password</span><input className="sf-input" name="password" type="password" required minLength={10} maxLength={200} autoComplete="new-password" /><span className="sf-hint">At least 10 characters.</span></label>}
        {current && state.message && <p role="alert" className="sf-notice sf-notice--error">{state.message}</p>}
        <div className="sf-form-actions"><button className="sf-pill sf-pill--primary" type="submit" disabled={pending}>{mode === 'reset' ? (pending ? 'Saving…' : 'Save new password') : (pending ? 'Sending…' : 'Send reset link')}</button></div>
      </form>}
    <p style={{ marginTop: '1.5rem' }}><Link className="sf-text-link" href="/account">Back to sign in</Link></p>
  </div>
}
