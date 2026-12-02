'use client'

import { resetDemo } from '@resto/core'

export default function Crash({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main role="alert" className="m-stack" style={{ maxWidth: 480, margin: '18vh auto', padding: 24, gap: 16 }}>
      <h1 className="m-title">Something went wrong</h1>
      <p className="m-muted">{error instanceof Error && error.message ? error.message : 'This page hit an unexpected error.'}</p>
      <button className="m-btn" onClick={retry}>Try again</button>
      <button
        className="m-btn m-btn-ghost"
        onClick={() => {
          resetDemo()
          retry()
        }}
      >
        Reset demo data
      </button>
    </main>
  )
}
