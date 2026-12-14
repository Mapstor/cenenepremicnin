// Site header, look G "Vse pike". Plain links, no JavaScript: the nav wraps on phones.
export default function SiteHeader() {
  return (
    <header style={{ background: '#203a8f', color: '#fff' }}>
      <div
        style={{
          maxWidth: 1232, margin: '0 auto', padding: '14px 24px', display: 'flex', flexWrap: 'wrap',
          alignItems: 'center', justifyContent: 'space-between', gap: '10px 24px',
        }}
      >
        <a href="/" style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 800, fontSize: 22, textDecoration: 'none', color: '#fff' }}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <circle cx="6" cy="7" r="3" fill="#fff" />
            <circle cx="15" cy="5" r="3" fill="#fff" />
            <circle cx="11" cy="14" r="3" fill="#e0502a" />
            <circle cx="18" cy="15" r="3" fill="#fff" />
            <circle cx="5" cy="17" r="3" fill="#e0502a" />
          </svg>
          Cene Nepremičnin
        </a>
        <nav aria-label="Glavni meni" className="cn-nav" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 22px', fontSize: 16, fontWeight: 700 }}>
          <a href="/#zemljevid">Zemljevid</a>
          <a href="/#regije">Regije</a>
          <a href="/#leta">Po letih</a>
          <a href="/o-podatkih">O podatkih</a>
        </nav>
      </div>
    </header>
  );
}
