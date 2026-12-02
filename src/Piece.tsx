import type { Color, PieceSymbol } from 'chess.js';
import { createContext, useContext } from 'react';
import { classicShapes } from './classicShapes';

export const pieceStyles={classic:'Classic',simple:'Simple',chessnut:'Chessnut',celtic:'Celtic',spatial:'Spatial',fantasy:'Fantasy'} as const;
export type PieceStyle = keyof typeof pieceStyles;
export const PieceStyleContext = createContext<PieceStyle>('classic');

export function isPieceStyle(value:string|null):value is PieceStyle {
  return value!==null && Object.hasOwn(pieceStyles,value);
}

// Original simple vector silhouettes. No external images, fonts or network requests.
export function Piece({ type, color, style:override }: { type: PieceSymbol; color: Color; style?:PieceStyle }) {
  const selectedStyle=useContext(PieceStyleContext);
  const style=override ?? selectedStyle;
  const className=`piece piece-${color} piece-${style}`;
  if(style!=='classic' && style!=='simple')return <img alt="" aria-hidden="true" draggable={false} className={className}
    data-piece={`${color}${type}`} src={`${import.meta.env.BASE_URL}pieces/${style}/${color}${type.toUpperCase()}.svg`}/>;
  const shapes: Record<PieceSymbol, React.ReactNode> = {
    p: <><circle cx="30" cy="16" r="7" /><path d="M26 24h8l2 13 6 8H18l6-8z" /></>,
    r: <><path d="M16 12h7v7h5v-7h5v7h5v-7h7v15l-7 5v12H23V32l-7-5z" /><path d="M22 27h17" /></>,
    n: <><path d="m18 44 4-11 10-8-7-2-7 6-5-5 8-13 14-4 9 13-3 12 3 12z" /><path d="m27 13 1-8 8 6M18 35l10 3" /><circle cx="28" cy="18" r="1.5" fill="currentColor" stroke="none" /></>,
    b: <><path d="M30 7c-3 5-12 9-12 17 0 6 5 9 9 10l-4 9h14l-4-9c4-1 9-4 9-10 0-8-9-12-12-17z" /><path d="m33 14-7 12" /></>,
    q: <><path d="m17 20 5 21h16l5-21-10 9-3-15-3 15z" /><circle cx="16" cy="17" r="3" /><circle cx="30" cy="11" r="3" /><circle cx="44" cy="17" r="3" /></>,
    k: <><path d="M30 5v12m-6-7h12" /><path d="M25 19c-10-6-16 5-9 12l7 7v6h14v-6l7-7c7-7 1-18-9-12l-5 6z" /><path d="M23 36h14" /></>,
  };
  return <svg key={`${color}-${type}-${style}`} data-piece={`${color}${type}`} viewBox="0 0 60 60" aria-hidden="true" className={className}>
    <g fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeWidth={style === 'classic' ? 1.8 : 2.2} strokeLinejoin="round" strokeLinecap="round">
      {style === 'classic' ? classicShapes[type] : <>{shapes[type]}<path d="M18 44h24l3 7H15z" /><path d="M14 52h32" /></>}
    </g>
  </svg>;
}
