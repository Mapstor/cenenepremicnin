'use client';
// Cookie banner, Google Analytics 4 and Microsoft Clarity. Both load only after "Sprejmi"; nothing is sent before.
// The choice lives in localStorage ("cn-consent": "granted" | "denied").
import { useEffect, useState } from 'react';

const GA_ID = 'G-Q5XBQGQZ43';
const CLARITY_ID = 'zsxr9tvnsf';
const KEY = 'cn-consent';

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } }
}

function read(): string | null {
  try { return window.localStorage.getItem(KEY); } catch { return null; }
}
function write(v: string) {
  try { window.localStorage.setItem(KEY, v); } catch { /* private mode: ask again next visit */ }
}

function loadClarity() {
  if (!window.clarity) {
    const c = function clarity() { (c.q = c.q || []).push(arguments); } as ((...args: unknown[]) => void) & { q?: unknown[] }; // eslint-disable-line prefer-rest-params
    window.clarity = c;
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
    document.head.appendChild(s);
  }
  // Consent signal Clarity needs for visitors from the EEA.
  window.clarity!('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
}

function loadGa() {
  loadClarity();
  if (window.gtag) { window.gtag('consent', 'update', { analytics_storage: 'granted' }); return; }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

function stopGa() {
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
  window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
  // Remove the GA cookies on this host and its parent domain.
  const host = window.location.hostname.replace(/^www\./, '');
  document.cookie.split(';').map((c) => c.trim().split('=')[0]).filter((n) => n.startsWith('_ga') || n === '_clck' || n === '_clsk').forEach((n) => {
    for (const d of ['', `; domain=${host}`, `; domain=.${host}`]) document.cookie = `${n}=; max-age=0; path=/${d}`;
  });
}

export default function Consent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const v = read();
    if (v === 'granted') loadGa();
    else if (v !== 'denied') setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener('cn-consent-open', reopen);
    return () => window.removeEventListener('cn-consent-open', reopen);
  }, []);

  if (!open) return null;
  const choose = (v: 'granted' | 'denied') => {
    write(v);
    if (v === 'granted') loadGa(); else stopGa();
    setOpen(false);
  };
  return (
    <div
      role="dialog"
      aria-label="Piškotki"
      style={{
        position: 'fixed', left: 16, right: 16, bottom: 16, zIndex: 50, maxWidth: 560, margin: '0 auto',
        background: '#fff', color: '#1b2130', border: '2px solid #1b2130', padding: '16px 18px', fontSize: 15, lineHeight: 1.5,
        boxShadow: '0 6px 24px rgba(27,33,48,.18)',
      }}
    >
      <p style={{ margin: 0 }}>
        Obiske bi radi šteli z Google Analytics in z Microsoft Clarity videli, kje se uporabniki na strani zatikajo. Oba
        nastavita piškotke in se brez vaše privolitve ne naložita.{' '}
        <a href="/zasebnost" style={{ color: '#1b2130', textDecorationColor: '#e0502a' }}>Več o zasebnosti</a>
      </p>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => choose('granted')}
          style={{ font: 'inherit', fontWeight: 800, padding: '9px 18px', border: '2px solid #c43d18', background: '#c43d18', color: '#fff', cursor: 'pointer' }}>
          Sprejmi
        </button>
        <button type="button" onClick={() => choose('denied')}
          style={{ font: 'inherit', fontWeight: 800, padding: '9px 18px', border: '2px solid #1b2130', background: '#fff', color: '#1b2130', cursor: 'pointer' }}>
          Zavrni
        </button>
      </div>
    </div>
  );
}
