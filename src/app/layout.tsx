import type { Metadata } from 'next'
import '@fontsource/schibsted-grotesk/400.css'
import '@fontsource/schibsted-grotesk/700.css'
import '@fontsource/schibsted-grotesk/800.css'
import './globals.css'
import SiteHeader from '@/components/site/SiteHeader'
import SiteFooter from '@/components/site/SiteFooter'
import Consent from '@/components/site/Consent'

export const metadata: Metadata = {
  title: 'Cene Nepremičnin | Interaktivni zemljevid cen nepremičnin v Sloveniji',
  description: 'Raziskujte cene nepremičnin v Sloveniji na interaktivnem zemljevidu. Podatki o prodajah stanovanj, hiš in zemljišč od 2007 do danes.',
  metadataBase: new URL('https://www.cenenepremicnin.com'),
  icons: {
    icon: '/icon.svg',
    apple: '/apple-icon.svg',
  },
  verification: {
    google: 'google12f8c2f9c03913a3',
  },
  openGraph: {
    title: 'Cene Nepremičnin | Interaktivni zemljevid cen nepremičnin v Sloveniji',
    description: 'Raziskujte cene nepremičnin v Sloveniji na interaktivnem zemljevidu. Podatki o prodajah stanovanj, hiš in zemljišč od 2007 do danes.',
    siteName: 'Cene Nepremičnin',
    locale: 'sl_SI',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cene Nepremičnin | Interaktivni zemljevid cen nepremičnin v Sloveniji',
    description: 'Raziskujte cene nepremičnin v Sloveniji na interaktivnem zemljevidu.',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="sl">
      <head>
        <meta charSet="utf-8" />
      </head>
      <body className="flex flex-col min-h-screen" style={{ fontFamily: "'Schibsted Grotesk', system-ui, sans-serif" }}>
        <SiteHeader />
        <main className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Consent />
      </body>
    </html>
  )
}
