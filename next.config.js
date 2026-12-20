/** @type {import('next').NextConfig} */

// Pages of the old site (Dec 2026 redesign). One hop each, permanent.
// Pages replaced by the homepage map:
const gone = ['/prodaje', '/lokacija', '/zemljevid/:path*']
// Old rankings folded into the rebuilt ones (14 Dec 2026).
const moved = [
  ['/lestvice/najdrazje-obcine', '/lestvice#obcine'],
  ['/lestvice/najcenejse-obcine', '/lestvice#obcine'],
  ['/lestvice/najvecje-podrazitve', '/statistika'],
  ['/lestvice/najdrazja-stanovanja', '/lestvice/najdrazje-nepremicnine#stanovanja'],
  ['/lestvice/najdrazje-hise', '/lestvice/najdrazje-nepremicnine#hise'],
  ['/lestvice/najdrazja-cena-m2', '/lestvice/najdrazje-nepremicnine'],
  ['/lestvice/najcenejsa-stanovanja-ljubljana', '/statistika/ljubljana'],
]

const nextConfig = {
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  // Sale pages and the popup endpoint read the ETN sales files at request time.
  outputFileTracingIncludes: {
    '/prodaja/[leto]/[id]': ['./src/data/etn/**/*', './public/data/map/index.json', './src/data/addr/index.json.gz', './src/data/places/**/*'],
    '/api/prodaje': ['./src/data/etn/**/*', './public/data/map/index.json'],
    '/api/naslov': ['./src/data/addr/**/*'],
  },
  async redirects() {
    return [
      ...gone.map((source) => ({ source, destination: '/', permanent: true })),
      ...moved.map(([source, destination]) => ({ source, destination, permanent: true })),
    ]
  },
}

module.exports = nextConfig
