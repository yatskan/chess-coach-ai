import type { ReactNode } from 'react';
import type { PieceSymbol } from 'chess.js';

// Original curved silhouettes with a shared layered plinth.
const base = <><path d="M20 43h20l3 5H17z" /><path d="M17 48h26l3 5H14z" /><path d="M19 48h22" fill="none" /></>;

export const classicShapes: Record<PieceSymbol, ReactNode> = {
  p: <>
    <path d="M25 24h10c-1 8 0 13 5 19H20c5-6 6-11 5-19z" />
    <path d="M23 22h14v4H23z" /><circle cx="30" cy="15" r="7" />{base}
  </>,
  r: <>
    <path d="M21 25h18l-2 15 3 3H20l3-3z" />
    <path d="M16 10h7v7h4v-7h6v7h4v-7h7v14l-5 4H21l-5-4z" />
    <path d="M21 24h18M23 39h14" fill="none" />{base}
  </>,
  n: <>
    <path d="M19 43c0-8 4-13 13-18l-9-1-5 5-7-4 7-12 10-4 4-4 3 7c11 4 14 17 7 31z" />
    <path d="M34 15c7 8 8 17 3 25M20 34c4-3 8-4 12-4M19 20l4-5" fill="none" />
    <circle cx="27" cy="17" r="1.7" fill="currentColor" stroke="none" />{base}
  </>,
  b: <>
    <path d="M26 28h8c-1 7 0 11 6 15H20c6-4 7-8 6-15z" />
    <path d="M30 7c-3 5-11 8-11 15 0 6 5 9 11 9s11-3 11-9c0-7-8-10-11-15z" />
    <circle cx="30" cy="7" r="2.3" />
    <path d="m34 14-8 10M24 33h12" fill="none" />{base}
  </>,
  q: <>
    <path d="M24 29h12c-2 6 0 10 4 14H20c4-4 6-8 4-14z" />
    <path d="m16 17 8 8 1-13 5 10 5-10 1 13 8-8-6 14H22z" />
    <circle cx="15" cy="15" r="2.5" /><circle cx="25" cy="10" r="2.5" />
    <circle cx="35" cy="10" r="2.5" /><circle cx="45" cy="15" r="2.5" />
    <path d="M23 34h14M23 39h14" fill="none" />{base}
  </>,
  k: <>
    <path d="M27 5h6v5h5v5h-5v6h-6v-6h-5v-5h5z" />
    <path d="M30 23c-10-10-20-2-14 7l7 6-3 7h20l-3-7 7-6c6-9-4-17-14-7z" />
    <path d="M23 35h14M24 39h12M30 24v8" fill="none" />{base}
  </>,
};
