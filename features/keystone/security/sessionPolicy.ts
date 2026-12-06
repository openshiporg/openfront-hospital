import { statelessSessions } from '@keystone-6/core/session'

const DEVELOPMENT_SESSION_SECRET = 'local-development-session-secret-change-before-deploying'
const MIN_PRODUCTION_SECRET_LENGTH = 32

export type SessionEnvironment = Partial<Pick<NodeJS.ProcessEnv, 'NODE_ENV' | 'SESSION_SECRET' | 'DATABASE_URL'>>

// Matches E-commerce: production only requires a session secret of at least 32 characters.
export function resolveSessionPolicy(environment: SessionEnvironment = process.env) {
  const production = environment.NODE_ENV === 'production'
  const configuredSecret = environment.SESSION_SECRET?.trim()

  if (production && (!configuredSecret || configuredSecret.length < MIN_PRODUCTION_SECRET_LENGTH)) {
    throw new Error(`SESSION_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters long`)
  }

  return {
    maxAge: 60 * 30,
    secret: configuredSecret || DEVELOPMENT_SESSION_SECRET,
    secure: production,
    sameSite: 'lax' as const,
    cookieName: 'keystonejs-session',
    path: '/',
  }
}

// Staff stay signed in while they work: the 30 minute limit counts from the last request, not from sign-in
// (HIPAA automatic logoff is an idle rule), and a session is renewed for at most one 12 hour shift.
export const SESSION_RENEW_AFTER_MS = 5 * 60 * 1000
export const SESSION_ABSOLUTE_LIMIT_MS = 12 * 60 * 60 * 1000

/** Whether a valid session should get a fresh 30 minute token now. A token with no stamps predates renewal. */
export function sessionRenewal(stamps: { issuedAt?: unknown; startedAt?: unknown } | null | undefined, now = Date.now()) {
  const issuedAt = Number(stamps?.issuedAt)
  const startedAt = Number(stamps?.startedAt)
  if (!Number.isFinite(issuedAt) || !Number.isFinite(startedAt) || issuedAt <= 0 || startedAt <= 0) return { renew: true, startedAt: now }
  if (now - startedAt >= SESSION_ABSOLUTE_LIMIT_MS) return { renew: false, startedAt }
  return { renew: now - issuedAt >= SESSION_RENEW_AFTER_MS, startedAt }
}

export function createSessionStrategy(environment: SessionEnvironment = process.env) {
  const sealed = statelessSessions<any>(resolveSessionPolicy(environment))
  return {
    async start({ context, data }: { context: any; data: any }) {
      if (data?.itemId && data?.listKey === 'User') {
        const user = await context.prisma.user.findUnique({
          where: { id: data.itemId },
          select: { securityVersion: true },
        })
        if (!user) return ''
        const expectedVersion = context.openfrontAuthenticationVersionSnapshot?.get?.(data.itemId)
        // The first account has no earlier version to compare with: it was created by this same request.
        // Its session may start only while it is the one account that exists and has never changed.
        const firstAccount = context.openfrontInitialUserSetup === true
          && Number(user.securityVersion || 1) === 1
          && (await context.prisma.user.count()) === 1
        if (!firstAccount && (!Number.isInteger(expectedVersion) || Number(expectedVersion) !== Number(user.securityVersion || 1))) return ''
        return sealed.start({
          context,
          data: {
            ...data,
            data: { ...(data.data || {}), securityVersion: Number(user.securityVersion || 1), issuedAt: Date.now(), startedAt: Date.now() },
          },
        })
      }
      return sealed.start({ context, data })
    },
    end: sealed.end,
    async get({ context }: { context: any }) {
      const issued = await sealed.get({ context })
      if (!issued?.itemId || issued.listKey !== 'User') return undefined
      const user = await context.prisma.user.findUnique({
        where: { id: issued.itemId },
        include: { role: true },
      })
      if (!user || Number(issued.data?.securityVersion || 1) !== Number(user.securityVersion || 1)) return undefined
      const renewal = sessionRenewal(issued.data)
      if (renewal.renew && context?.res && !context.res.headersSent) {
        try {
          await sealed.start({
            context,
            data: { itemId: user.id, listKey: 'User', data: { securityVersion: Number(user.securityVersion || 1), issuedAt: Date.now(), startedAt: renewal.startedAt } },
          })
        } catch { /* the current token is still valid; renewal is retried on the next request */ }
      }
      return {
        itemId: user.id,
        listKey: 'User',
        data: {
          name: user.name,
          email: user.email,
          securityVersion: user.securityVersion,
          role: user.role,
        },
      }
    },
  }
}
