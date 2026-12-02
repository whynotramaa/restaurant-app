import { Redirect } from 'expo-router'
import { prefs } from '@/lib/storage'
import { pathFor, useMe, useUser } from '@/lib/session'

export default function Index() {
  const { person, views, view } = useMe()
  const { user } = useUser()
  if (person && views.length) return <Redirect href={view ? pathFor(view) : '/switch'} />
  if (user) return <Redirect href={user.onboarded ? '/user' : '/onboarding'} />
  if (!prefs.get('welcomed')) return <Redirect href="/welcome" />
  return <Redirect href="/sign-in" />
}
