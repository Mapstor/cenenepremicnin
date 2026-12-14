/** @type {import('next').NextConfig} */

// Pages of the old site (Dec 2026 redesign). One hop each.
// Permanent: pages built on the old medians or replaced by the homepage map.
// Temporary (307): the sales-list rankings, which may come back rebuilt from the new data.
const gone = ['/prodaje', '/lokacija', '/zemljevid/:path*',
  '/lestvice/najdrazje-obcine', '/lestvice/najcenejse-obcine', '/lestvice/najvecje-podrazitve']
// Pages with Google clicks in Sept–Dec 2026 that will come back rebuilt from the new data.
const later = ['/statistika', '/lestvice', '/lestvice/novogradnje', '/lestvice/najdrazje-nepremicnine', '/lestvice/najdrazja-stanovanja',
  '/lestvice/najdrazje-hise', '/lestvice/najdrazja-cena-m2', '/lestvice/najcenejsa-stanovanja-ljubljana']

const nextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  // Sale pages and the popup endpoint read the ETN sales files at request time.
  outputFileTracingIncludes: {
    '/prodaja/[leto]/[id]': ['./src/data/etn/**/*', './public/data/map/index.json'],
    '/api/prodaje': ['./src/data/etn/**/*', './public/data/map/index.json'],
  },
  async redirects() {
    return [
      ...gone.map((source) => ({ source, destination: '/', permanent: true })),
      ...later.map((source) => ({ source, destination: '/', permanent: false })),
    ]
  },
}

module.exports = nextConfig
