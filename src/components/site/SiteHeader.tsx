// Site header, look B (cadastral plan). Plain links, no JavaScript: the nav wraps on phones.
export default function SiteHeader() {
  return (
    <header style={{ borderBottom: '1px solid #dfe3e9', background: '#fff', color: '#1a2230' }}>
      <div
        style={{
          maxWidth: 1200, margin: '0 auto', padding: '16px 24px', display: 'flex', flexWrap: 'wrap',
          alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px',
        }}
      >
        <a href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 22, textDecoration: 'none', color: '#1a2230' }}>
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <rect x="1.5" y="1.5" width="23" height="23" fill="none" stroke="#1a2230" strokeWidth="2" />
            <path d="M1.5 12 L13 9 L24.5 15 M13 9 V24.5" fill="none" stroke="#1a2230" strokeWidth="2" />
            <circle cx="18" cy="18" r="3" fill="#c8102e" />
          </svg>
          Cene Nepremičnin
        </a>
        <nav aria-label="Glavni meni" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 22px', fontSize: 16, fontWeight: 600 }}>
          <a href="/#regije">Regije</a>
          <a href="/prodaje">Vse prodaje</a>
          <a href="/#novogradnje">Novogradnje</a>
          <a href="/#leta">Po letih</a>
          <a href="/lokacija">Iskanje po naslovu</a>
        </nav>
      </div>
    </header>
  );
}
