// Thème clair : fond blanc, titres en bleu, jaune vif pour l'action et les offres.
export const C = {
  bg: '#FFFFFF',
  bg2: '#FFFFFF',
  card: '#F4F6FC',
  card2: '#E8EDFB',
  line: '#DCE2F2',
  text: '#101735',
  muted: '#5A6386',
  faint: '#8C94B3',
  title: '#1D4ED8',
  primary: '#1D4ED8',
  primaryInk: '#FFFFFF',
  primarySoft: 'rgba(29,78,216,0.10)',
  accent: '#FFC83D',
  accentInk: '#241A00',
  ok: '#0E9F6E',
  okSoft: 'rgba(14,159,110,0.12)',
  ko: '#DC3545',
  koSoft: 'rgba(220,53,69,0.10)',
  warn: '#C77700',
} as const;

export const R = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const F = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: C.title, letterSpacing: -0.4 },
  h2: { fontSize: 20, fontWeight: '800' as const, color: C.title },
  h3: { fontSize: 16, fontWeight: '700' as const, color: C.text },
  body: { fontSize: 15, color: C.text, lineHeight: 22 },
  small: { fontSize: 13, color: C.muted, lineHeight: 18 },
};

/** 150000 → « 150 000 FCFA » */
export const fcfa = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
