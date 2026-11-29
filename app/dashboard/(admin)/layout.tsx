export const dynamic = 'force-dynamic';

import { DashboardLayout } from '@/features/dashboard/components/DashboardLayout';
import { getAdminMetaAction, getAuthenticatedUser } from '@/features/dashboard/actions';
import { keystoneClient } from '@/features/dashboard/lib/keystoneClient';

export default async function ListLayout({ children }: { children: React.ReactNode }) {
  // Fetch adminMeta and user data server-side to avoid loading states
  const [adminMetaResponse, userResponse] = await Promise.all([
    getAdminMetaAction(),
    getAuthenticatedUser()
  ]);
  
  const adminMeta = adminMetaResponse.success ? adminMetaResponse.data : null;
  const signedIn = userResponse.success ? userResponse.data?.authenticatedItem : null;
  // The "your practice is empty" welcome card is for a practice that has not been set up. Once the practice
  // profile exists, a staff member who never opened the card is not told the practice is empty.
  let user = signedIn;
  if (signedIn && (signedIn.onboardingStatus === 'not_started' || signedIn.onboardingStatus === 'in_progress')) {
    const practice = await keystoneClient<{ hospitalProfilesCount: number }>(`query PracticeIsSetUp { hospitalProfilesCount }`);
    if (practice.success && practice.data.hospitalProfilesCount > 0) user = { ...signedIn, onboardingStatus: 'completed' };
  }

  return (
    <DashboardLayout adminMeta={adminMeta} authenticatedItem={user}>
      {children}
    </DashboardLayout>
  );
}