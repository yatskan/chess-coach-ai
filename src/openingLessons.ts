import { Chess } from 'chess.js';
import { replay } from './game';

// Original teaching notes, reviewed against the sources in docs/COACH_POLICY.md.
// Anchors are exact legal positions, so an opening name alone cannot select a lesson.
export const openingLessons = [
  { name: 'Scandinavian Defense', anchor: ['e4','d5'], line: ['e4','d5','exd5','Qxd5','Nc3','Qa5'], idea: 'Black challenges e4 immediately with ...d5. After exd5, the usual choices are ...Qxd5, when Nc3 develops with an attack on the queen, or ...Nf6, preparing a knight recapture. The ...c6 gambit offers a pawn for development; after dxc6, ...Nxc6 recovers the advanced pawn while developing.' },
  { name: 'Italian Game', anchor: ['e4','e5','Nf3','Nc6','Bc4'], line: ['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d4'], idea: 'White gets the knight and bishop out quickly, then can use c3 to support d4 and challenge the center. The bishop on c4 points toward f7. Black develops and fights for the same central squares.' },
  { name: 'Ruy Lopez', anchor: ['e4','e5','Nf3','Nc6','Bb5'], line: ['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','Nf6','O-O'], idea: 'The bishop on b5 puts pressure on the knight that defends e5. White develops, castles and prepares a fight for the center. It is usually better to build that pressure patiently than to rush into taking the e5 pawn.' },
  { name: 'French Defense', anchor: ['e4','e6'], line: ['e4','e6','d4','d5','e5','c5'], idea: 'Black prepares d5 to challenge White’s center. In this example White gains space with e5, and Black strikes at the pawn chain with c5. Black also needs a plan for the bishop on c8, whose diagonal is blocked by the e6 pawn.' },
  { name: 'Caro-Kann Defense', anchor: ['e4','c6'], line: ['e4','c6','d4','d5','e5','Bf5'], idea: 'Black uses c6 to support d5 and challenge the center. Unlike the French, the light-squared bishop can come out before e6 closes its diagonal. White has more space in this example; Black aims for a solid position and steady development.' },
  { name: 'Sicilian Defense', anchor: ['e4','c5'], line: ['e4','c5','Nf3','d6','d4','cxd4','Nxd4'], idea: 'Black’s c5 pawn contests d4 from the side. In this Open Sicilian example, White opens the center with d4 and gets active pieces; Black exchanges a flank pawn for a central pawn. The uneven pawn structure gives both sides different plans.' },
  { name: 'Queen’s Gambit', anchor: ['d4','d5','c4'], line: ['d4','d5','c4','e6','Nc3','Nf6'], idea: 'White uses c4 to challenge the pawn on d5 rather than letting Black keep an easy grip on the center. Black can support d5 with e6, as here, or capture on c4. Both sides need to develop their pieces before chasing pawns.' },
  { name: 'King’s Knight Opening', anchor: ['e4','e5','Nf3'], line: ['e4','e5','Nf3','Nc6','Bc4'], idea: 'White claims central space with e4, then develops the knight to f3 to attack e5. Black can defend with Nc6 and bring out a piece at the same time. White can then choose Bc4 for the Italian Game or Bb5 for the Ruy Lopez.' },
  { name: 'Open Game', anchor: ['e4','e5'], line: ['e4','e5','Nf3','Nc6'], idea: 'Both sides put a pawn in the center and open paths for their bishops. The next job is to develop the knights and bishops and get the king safe. Nf3 attacks e5; Nc6 develops a knight while defending it.' },
];
const key = (fen: string) => fen.split(' ').slice(0,4).join(' ');
const anchors = openingLessons.map(lesson => ({ lesson, position: key(replay(lesson.anchor).fen()) }));

export function numberedLine(moves: readonly string[]): string {
  const board = new Chess();
  return moves.map((san,index) => {
    const move = board.move(san);
    return `${index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ''}${move.san}`;
  }).join(' ');
}

export function openingLesson(moves: readonly string[]) {
  const board = new Chess();
  let found: typeof anchors[number] | undefined;
  // Later positions replace earlier families, but do not infer theory from a retained name.
  for (const san of moves.slice(0, 24)) {
    board.move(san);
    const match = anchors.find(item => item.position === key(board.fen()));
    if (match) found = match;
  }
  return found?.lesson ?? null;
}
