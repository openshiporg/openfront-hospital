import { notFound } from 'next/navigation'

// Any address the site does not have shows the practice's own not-found page (header, menu and a way back)
// instead of the bare framework one.
export const metadata = { title: 'Page not found' }
export default function MissingPage() {
  notFound()
}
