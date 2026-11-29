import Link from 'next/link'
import { PageContainer } from '@/features/dashboard/components/PageContainer'
import { Button } from '@/components/ui/button'

/** A wrong or unavailable staff address keeps the sidebar and offers a way back. */
export default function DashboardNotFound() {
  return (
    <PageContainer
      title="Page not found"
      header={<h1 className="text-lg font-semibold md:text-2xl">Page not found</h1>}
      breadcrumbs={[{ type: 'link' as const, label: 'Dashboard', href: '/dashboard' }, { type: 'page' as const, label: 'Page not found' }]}
    >
      <div className="flex max-w-xl flex-col gap-4 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">This page does not exist, or your role cannot open it. Use the menu, or go back to the dashboard.</p>
        <div><Button asChild className="h-11"><Link href="/dashboard">Back to dashboard</Link></Button></div>
      </div>
    </PageContainer>
  )
}
