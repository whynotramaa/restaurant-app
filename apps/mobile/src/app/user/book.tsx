import { router, useLocalSearchParams } from 'expo-router'
import { fmtDateLong, fmtTime } from '@resto/core'
import { useUser } from '@/lib/session'
import { UserScreen } from '@/views/user/head'
import { BookForm } from '@/views/user/book-form'

export default function Book() {
  const { special } = useLocalSearchParams<{ special?: string }>()
  const { s } = useUser()
  const sp = s.specials.find((x) => x.id === special)
  return (
    <UserScreen back title={sp ? sp.title : 'Book a table'} sub={sp ? `${fmtDateLong(sp.at)}, ${fmtTime(sp.at)}` : undefined}>
      <BookForm special={special} onBooked={() => router.dismissTo('/user/visit')} />
    </UserScreen>
  )
}
