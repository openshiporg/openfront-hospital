import { ResetPage } from "@/features/dashboard/screens/ResetPage";

// Read the mail settings at request time: a build-time render would freeze "no email delivery" into the page.
export const dynamic = "force-dynamic";

export default ResetPage;
