import assert from 'node:assert/strict'
import test from 'node:test'
import { parse } from 'graphql'

import { requestsInitialUserSetup } from './graphqlSecurity'
import { createSessionStrategy } from './sessionPolicy'

const environment = { NODE_ENV: 'test', SESSION_SECRET: 'x'.repeat(48) } as any

function context(options: { users: number; securityVersion?: number; setup?: boolean; snapshot?: Map<string, number> }) {
  const headers: Record<string, unknown> = {}
  return {
    openfrontInitialUserSetup: options.setup,
    openfrontAuthenticationVersionSnapshot: options.snapshot,
    prisma: { user: { findUnique: async () => ({ securityVersion: options.securityVersion ?? 1 }), count: async () => options.users } },
    req: { headers: {} },
    res: { headersSent: false, getHeader: (name: string) => headers[name], setHeader: (name: string, value: unknown) => { headers[name] = value }, appendHeader: (name: string, value: unknown) => { headers[name] = value } },
  }
}
const start = (options: Parameters<typeof context>[0]) => createSessionStrategy(environment).start({ context: context(options), data: { listKey: 'User', itemId: 'u1' } })

test('first-account setup is recognised only as the single top-level mutation field', () => {
  assert.equal(requestsInitialUserSetup(parse('mutation($d: CreateInitialUserInput!) { authenticate: createInitialUser(data: $d) { __typename } }')), true)
  assert.equal(requestsInitialUserSetup(parse('mutation { createInitialUser(data: {}) { __typename } authenticateUserWithPassword(email: "a", password: "b") { __typename } }')), false)
  assert.equal(requestsInitialUserSetup(parse('mutation { authenticateUserWithPassword(email: "a", password: "b") { __typename } }')), false)
  assert.equal(requestsInitialUserSetup(parse('query { redirectToInit }')), false)
  assert.equal(requestsInitialUserSetup(parse('mutation A { createInitialUser(data: {}) { __typename } } mutation B { endSession }'), 'B'), false)
})

test('the first account is signed in by the request that created it', async () => {
  assert.ok(String(await start({ users: 1, setup: true })).length > 40)
})

test('a session never starts without a checked sign-in once the practice has accounts', async () => {
  assert.equal(await start({ users: 1 }), '')
  assert.equal(await start({ users: 2, setup: true }), '')
  assert.equal(await start({ users: 1, setup: true, securityVersion: 2 }), '')
  assert.equal(await start({ users: 3, snapshot: new Map([['u1', 2]]), securityVersion: 3 }), '')
  assert.ok(String(await start({ users: 3, snapshot: new Map([['u1', 1]]) })).length > 40)
})
