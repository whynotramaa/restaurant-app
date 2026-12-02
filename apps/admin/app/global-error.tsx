'use client'

import './globals.css'
import Crash from './error'

export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <Crash {...props} />
      </body>
    </html>
  )
}
