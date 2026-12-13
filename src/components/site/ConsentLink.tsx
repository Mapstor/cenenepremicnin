'use client';
// Reopens the cookie banner (footer and privacy page).
export default function ConsentLink() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event('cn-consent-open'))}
      style={{ font: 'inherit', color: 'inherit', background: 'none', border: 0, padding: 0, cursor: 'pointer', textDecoration: 'underline', textDecorationColor: '#e0502a', textUnderlineOffset: 3 }}
    >
      Nastavitve piškotkov
    </button>
  );
}
