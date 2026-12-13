// Small formatters shared by server pages and client components (no Node imports here).
export const NB = '\u00a0';

/** 13.450 – grouping on for every number, also 4-digit ones. */
export const grp = (n: number) =>
  new Intl.NumberFormat('sl-SI', { useGrouping: 'always' } as Intl.NumberFormatOptions).format(n);

/** 12. 11. 2026 with non-breaking spaces. */
export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}.${NB}${m}.${NB}${y}`;
};

export const regionSlug = (r: string) =>
  r.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Old municipality URLs (kept for their rankings): lower case, č/š/ž → c/s/z, spaces → dashes, dots kept. */
export const obcinaSlug = (name: string) =>
  name.toLowerCase().replace(/č/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/\s+/g, '-');

/**
 * Slovene noun form after a number: forms = [1, 2, 3–4, 5+], e.g.
 * ['prodaja', 'prodaji', 'prodaje', 'prodaj']. Uses the last two digits as Slovene does.
 */
export function plural(n: number, forms: [string, string, string, string]) {
  const k = n % 100;
  if (k === 1) return forms[0];
  if (k === 2) return forms[1];
  if (k === 3 || k === 4) return forms[2];
  return forms[3];
}
