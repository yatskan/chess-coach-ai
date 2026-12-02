import { useRef, useState } from 'react';
import { type Chess, type Color, type Square } from 'chess.js';
import { Piece } from './Piece';
import { annotationForDisplay, type Annotation } from './analysis';
import { bookDescription, type BookMatch } from './openings';
import { BookIcon } from './BookIcon';
import { TacticOverlay } from './TacticOverlay';
import {boardColors,type BoardTheme} from './boardThemes';

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

export function Board({ chess, orientation, selected, onSquare, canMove, theme='sand',annotation, book, recentAnnotations, recentBooks, highlights,hintSquare,historyKeysEnabled=false }: {
  chess: Chess; orientation: Color; selected: Square | null; onSquare: (square: Square) => void; canMove: boolean;historyKeysEnabled?:boolean;
  annotation?: Annotation;
  theme?:BoardTheme;
  book?: BookMatch;
  recentAnnotations?: ReadonlyMap<number, Annotation>;
  recentBooks?: ReadonlyMap<number, BookMatch>;
  highlights?:{arrows:readonly {from:Square;to:Square}[];squares:readonly Square[]};
  hintSquare?:Square;
}) {
  const [focusIndex, setFocusIndex] = useState(orientation === 'w' ? 52 : 12);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const files = orientation === 'w' ? 'abcdefgh' : 'hgfedcba';
  const ranks = orientation === 'w' ? '87654321' : '12345678';
  const legal = selected && canMove ? chess.moves({ square: selected, verbose: true }).map(move => move.to) : [];
  const last = chess.history({ verbose: true }).at(-1);
  const history = chess.history({ verbose: true });
  return <div className="board-frame">
    <div className="board" data-theme={theme} style={theme==='sand' ? undefined : boardColors(theme)} data-fen={chess.fen()} role="group" aria-label={historyKeysEnabled ? 'Chessboard. Left and right arrows review moves; up and down arrows navigate squares.':'Chessboard. Use arrow keys to navigate, Enter to select a piece and destination.'}>
      {[...ranks].flatMap((rank, row) => [...files].map((file, col) => {
        const square = `${file}${rank}` as Square;
        const piece = chess.get(square);
        // Keep one badge per side's most recent move while its moved piece remains there.
        const recent = history.slice(-2).reverse().find(move => move.to === square && piece?.color === move.color && piece?.type === (move.promotion ?? move.piece));
        const recentIndex = recent ? history.indexOf(recent) : -1;
        const squareBook = square === last?.to ? book : recentBooks?.get(recentIndex);
        const squareAnnotation = annotationForDisplay(square === last?.to ? annotation : recentAnnotations?.get(recentIndex), !!squareBook);
        const index = row * 8 + col;
        const isLast = square === last?.from || square === last?.to;
        const checked = piece?.type === 'k' && piece.color === chess.turn() && chess.isCheck();
        const hinted=square===hintSquare;
        const label = `${square}${piece ? `, ${piece.color === 'w' ? 'White' : 'Black'} ${NAMES[piece.type]}` : ', empty'}${hinted ? ', coach hint' : ''}${selected === square ? ', selected' : ''}${legal.includes(square) ? ', legal destination' : ''}${squareAnnotation ? `, ${squareAnnotation.label} ${squareAnnotation.symbol}` : ''}${!squareAnnotation && squareBook ? `, ${bookDescription(squareBook)}` : ''}`;
        return <button key={square} ref={element => { buttons.current[index] = element; }}
          type="button" data-square={square} data-coach-hint={hinted || undefined} tabIndex={focusIndex === index ? 0 : -1} aria-label={label}
          aria-pressed={selected === square}
          className={`square ${(row + col) % 2 ? 'dark' : 'light'} ${isLast ? 'last' : ''} ${selected === square ? 'selected' : ''} ${checked ? 'checked' : ''}`}
          onFocus={() => setFocusIndex(index)} onClick={() => onSquare(square)}
          onKeyDown={event => {
            const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
            if (delta === undefined) return;
            event.preventDefault();
            const next = Math.max(0, Math.min(63, index + delta));
            setFocusIndex(next); buttons.current[next]?.focus();
          }}>
          {col === 0 && <span className="rank-label">{rank}</span>}
          {row === 7 && <span className="file-label">{file}</span>}
          {piece && <Piece key={`${square}-${piece.color}-${piece.type}`} type={piece.type} color={piece.color} />}
          {legal.includes(square) && <span className={piece ? 'capture-ring' : 'move-dot'} />}
          {squareAnnotation && <span className={`move-annotation ${squareAnnotation.kind}`} title={`${squareAnnotation.label}${squareAnnotation.detail ? ` · ${squareAnnotation.detail}` : ''}`} aria-hidden="true">{squareAnnotation.symbol}</span>}
          {!squareAnnotation && squareBook && <span className="move-annotation book-annotation" title={bookDescription(squareBook)} aria-hidden="true"><BookIcon /></span>}
        </button>;
      }))}
      {highlights && <TacticOverlay orientation={orientation} {...highlights}/>}
    </div>
  </div>;
}
