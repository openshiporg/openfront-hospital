/**
 * HomePage for Dashboard 2 - Server Component
 * Follows Dashboard1's server-side rendering approach
 */

import React from 'react'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageContainer } from '../../components/PageContainer'
import { getAdminMetaAction, getAuthenticatedUser, getListCounts } from '../../actions'
import { visiblePlatformItems, visibleSidebarLists } from '../../lib/sidebarAccess'
import { getPlatformNavItemsWithBasePath } from '@/features/platform/lib/navigation'
import { cn } from '@/lib/utils'

interface ListCardProps {
  list: any
  count?: number | null
  hideCreate?: boolean
}

function ListCard({ list, count, hideCreate = false }: ListCardProps) {
  const isSingleton = list.isSingleton || false
  const href = `/dashboard/${list.path}${isSingleton ? '/1' : ''}`

  return (
    <Card className={cn(
      'relative bg-gradient-to-bl from-background to-muted/80 shadow-xs hover:bg-muted transition-colors'
    )}>
      <Link prefetch={false} href={href}>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold text-foreground">
            {list.label}
          </h3>
          <p className="mt-1 min-h-4 text-xs text-muted-foreground">
            {isSingleton 
              ? 'Singleton' 
              : typeof count === 'number'
                ? `${count} item${count !== 1 ? 's' : ''}`
                : null
            }
          </p>
        </CardContent>
      </Link>
      
      {!hideCreate && !isSingleton && (
        <Link 
          prefetch={false}
          href={`/dashboard/${list.path}/create`}
          className="absolute top-3 right-3"
        >
          <Button
            variant="outline" 
            size="icon"
            className="h-7 w-7"
            title={`Add ${list.singular?.toLowerCase() || 'item'}`}
          >
            <PlusIcon className="h-4 w-4" />
            <span className="sr-only">Create new {list.label}</span>
          </Button>
        </Link>
      )}
    </Card>
  )
}

export async function HomePage() {
  // The home screen is the practice's work, not its database tables: one card per staff page this role can open.
  const [adminMetaResponse, me] = await Promise.all([getAdminMetaAction(), getAuthenticatedUser()])
  const viewer = me.success ? (me.data as any)?.authenticatedItem : null
  const lists = adminMetaResponse.success ? (adminMetaResponse.data?.lists || []) : []
  const pages = visiblePlatformItems(getPlatformNavItemsWithBasePath('/dashboard'), lists as any[], viewer)
  const records = visibleSidebarLists(lists as any[], viewer)

  let countData: Record<string, number> = {}
  if (records.length > 0) {
    const countResponse = await getListCounts(records)
    if (countResponse.success && countResponse.data) countData = countResponse.data
  }

  const firstName = String(viewer?.name || '').trim().split(/\s+/)[0]
  const header = (
    <div className="flex flex-col">
      <h1 className="text-lg font-semibold md:text-2xl">{firstName ? `Welcome, ${firstName}` : 'Welcome'}</h1>
      <p className="text-muted-foreground">Pick up where the practice is today.</p>
    </div>
  )
  const breadcrumbs = [{ type: 'page' as const, label: 'Dashboard' }]

  return (
    <PageContainer title="Dashboard" header={header} breadcrumbs={breadcrumbs}>
      <div className="w-full max-w-5xl p-4 md:p-6 flex flex-col gap-6">
        {pages.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 md:gap-4">
            {pages.map((page) => {
              const Icon = page.icon
              return (
                <Card key={page.href} className="bg-gradient-to-bl from-background to-muted/80 shadow-xs hover:bg-muted transition-colors">
                  <Link prefetch={false} href={page.href} className="block h-full">
                    <CardContent className="p-4">
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />{page.title}
                      </h2>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{page.description}</p>
                    </CardContent>
                  </Link>
                </Card>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Your role has no staff pages yet. Ask a practice administrator to give you access.</p>
        )}

        {records.length > 0 && (
          <details className="rounded-lg border">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">All records ({records.length} kinds)</summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 md:gap-4 border-t p-4">
              {records.map((list: any) => (
                <ListCard key={list.key} list={list} count={countData[list.key] ?? null} hideCreate={list.hideCreate ?? false} />
              ))}
            </div>
          </details>
        )}
      </div>
    </PageContainer>
  )
}

export default HomePage
