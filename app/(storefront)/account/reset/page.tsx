import { ResetPasswordPage } from '@/features/storefront/screens/account/ResetPasswordPage'
import { StorefrontShell } from '@/features/storefront/components/StorefrontShell'
import { getHospitalBranding } from '@/features/storefront/lib/data/branding'
import { passwordResetEmailAvailable } from '@/features/dashboard/lib/authFlow'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Reset your password' }

export default async function PatientResetRoute() {
  const profile = await getHospitalBranding()
  return <StorefrontShell profile={profile} current="account" bookingBar={false}><ResetPasswordPage emailAvailable={passwordResetEmailAvailable()} supportPhone={profile.supportPhone} supportPhoneHref={profile.supportPhoneHref} /></StorefrontShell>
}
