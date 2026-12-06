import assert from 'node:assert/strict'
import test from 'node:test'

import { SESSION_ABSOLUTE_LIMIT_MS, SESSION_RENEW_AFTER_MS, sessionRenewal } from './sessionPolicy'
import { renewedSessionCookie } from '../../dashboard/middleware'
import { searchPlaceholderLabels } from '../../dashboard/components/FilterBar'

test('an active session is renewed after five minutes and never past one twelve hour shift', () => {
  const now = 1_800_000_000_000
  assert.deepEqual(sessionRenewal({ issuedAt: now - 60_000, startedAt: now - 60_000 }, now), { renew: false, startedAt: now - 60_000 })
  assert.equal(sessionRenewal({ issuedAt: now - SESSION_RENEW_AFTER_MS, startedAt: now - 3_600_000 }, now).renew, true)
  assert.equal(sessionRenewal({ issuedAt: now - SESSION_RENEW_AFTER_MS, startedAt: now - 3_600_000 }, now).startedAt, now - 3_600_000)
  assert.equal(sessionRenewal({ issuedAt: now - SESSION_RENEW_AFTER_MS, startedAt: now - SESSION_ABSOLUTE_LIMIT_MS }, now).renew, false)
  // A token sealed before renewal existed gets stamps on its next request.
  assert.deepEqual(sessionRenewal({}, now), { renew: true, startedAt: now })
  assert.deepEqual(sessionRenewal({ issuedAt: 'x', startedAt: null }, now), { renew: true, startedAt: now })
})

test('only a well formed session cookie is passed from the internal response to the browser', () => {
  const token = 'Fe26.2**' + 'a'.repeat(80)
  assert.equal(renewedSessionCookie(new Headers({ 'set-cookie': `keystonejs-session=${token}; Path=/; HttpOnly` })), token)
  assert.equal(renewedSessionCookie(new Headers({ 'set-cookie': 'other=1; Path=/' })), null)
  assert.equal(renewedSessionCookie(new Headers({ 'set-cookie': 'keystonejs-session=; Max-Age=0' })), null)
  assert.equal(renewedSessionCookie(new Headers({ 'set-cookie': 'keystonejs-session=short; Path=/' })), null)
  assert.equal(renewedSessionCookie(null), null)
})

test('the list search placeholder names staff fields only', () => {
  const fields = { documentNumber: { label: 'Document Number' }, status: { label: 'Status' }, operationKeyHash: { label: 'Operation Key Hash' }, title: { label: 'Title' }, content: { label: 'Content' }, passwordResetToken: { label: 'Password Reset Token' }, documentType: { label: 'Document Type' }, patient: { label: 'Patient' } }
  assert.deepEqual(searchPlaceholderLabels(['documentNumber', 'status', 'operationKeyHash', 'requestHash', 'documentType', 'title', 'content', 'passwordResetToken'], fields), ['Document Number', 'Status', 'Document Type', 'Title'])
  assert.deepEqual(searchPlaceholderLabels(undefined, fields), [])
})
