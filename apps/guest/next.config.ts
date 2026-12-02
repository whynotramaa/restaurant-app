import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'export',
  basePath: '/guest',
  env: { NEXT_PUBLIC_BASE_PATH: '/guest' },
  transpilePackages: ['@resto/domain', '@resto/core'],
  images: { unoptimized: true },
}

export default config
