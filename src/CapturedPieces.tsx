import { Piece } from './Piece';
import type { Color, PieceSymbol } from 'chess.js';

const LABELS: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

export function CapturedPieces({ pieces, color, owner }: { pieces: readonly PieceSymbol[]; color: Color; owner: string }) {
  return <div className="captured-pieces" role="group" aria-label={`${owner} captured pieces`}>
    {pieces.map((piece, index) => <span className="captured-piece" key={`${piece}-${index}`} role="img" aria-label={`${owner} captured ${LABELS[piece]}`}><Piece type={piece} color={color} /></span>)}
  </div>;
}
