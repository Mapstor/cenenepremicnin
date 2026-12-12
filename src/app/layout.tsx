import type { Metadata } from 'next'
import '@fontsource/schibsted-grotesk/400.css'
import '@fontsource/schibsted-grotesk/700.css'
import '@fontsource/schibsted-grotesk/800.css'
import Script from 'next/script'
import './globals.css'
import SiteHeader from '@/components/site/SiteHeader'
import SiteFooter from '@/components/site/SiteFooter'
import Providers from '@/components/Providers'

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
    url: 'https://www.cenenepremicnin.com',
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
        {/* Google Analytics */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-Q5XBQGQZ43"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-Q5XBQGQZ43');
          `}
        </Script>
        <Providers>
          <SiteHeader />
          <main className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  )
}
