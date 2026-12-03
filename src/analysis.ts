import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { replay } from './game';

export type Score = { kind: 'cp'; value: number } | { kind: 'mate'; winner: Color; moves: number };
export type Wdl = readonly [number, number, number];
export interface AnalysisLine { score: Score; depth: number; move: string | null; pv: string[]; wdl?: Wdl }
export interface Observation { key: string; fen: string; depth: number; lines: AnalysisLine[]; terminal: boolean }
export interface MoveAssessment { key: string; beforeFen: string; afterFen: string; mover: Color; move: string; best: Observation; played: AnalysisLine }
export type AnnotationSymbol = '??' | '?' | '×' | '?!' | '!?' | '★' | '!' | '!!';
export interface Annotation { symbol: AnnotationSymbol; label: string; kind: 'blunder' | 'mistake' | 'miss' | 'inaccuracy' | 'interesting' | 'best' | 'great' | 'brilliant'; detail?: string }

export function annotationForDisplay(annotation: Annotation | undefined, isBook: boolean): Annotation | undefined {
  return isBook && annotation?.kind === 'best' ? undefined : annotation;
}

export const analysisKey = (moves: readonly string[]) => moves.join(' ');
const pieceValue: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function capturedBy(chess: Chess): Record<Color, PieceSymbol[]> {
  const result: Record<Color, PieceSymbol[]> = { w: [], b: [] };
  for (const move of chess.history({ verbose: true })) if (move.captured) result[move.color].push(move.captured);
  result.w.sort((a, b) => pieceValue[b] - pieceValue[a]);
  result.b.sort((a, b) => pieceValue[b] - pieceValue[a]);
  return result;
}

export function parseInfo(line: string, turn: Color): { rank: number; line: AnalysisLine } | null {
  if (!line.startsWith('info ') || /\b(?:lowerbound|upperbound)\b/.test(line)) return null;
  const score = /\bscore (cp|mate) (-?\d+)\b/.exec(line);
  const depth = /\bdepth (\d+)\b/.exec(line);
  const rank = Number(/\bmultipv (\d+)\b/.exec(line)?.[1] ?? 1);
  const pv = /\bpv (.+)$/.exec(line)?.[1].trim().split(/\s+/);
  if (!score || !depth || !pv?.length || rank < 1 || rank > 2) return null;
  const raw = Number(score[2]);
  // UCI reports from the root side to move. The application always stores White's perspective.
  const normalized: Score = score[1] === 'cp' ? { kind: 'cp', value: raw * (turn === 'w' ? 1 : -1) } :
    { kind: 'mate', winner: raw > 0 ? turn : turn === 'w' ? 'b' : 'w', moves: Math.abs(raw) };
  const values = /\bwdl (\d+) (\d+) (\d+)\b/.exec(line)?.slice(1).map(Number);
  const wdl: Wdl | undefined = values && values.reduce((a, b) => a + b, 0) === 1000 ?
    turn === 'w' ? [values[0], values[1], values[2]] : [values[2], values[1], values[0]] : undefined;
  return { rank, line: { score: normalized, depth: Number(depth[1]), move: pv[0], pv, wdl } };
}

export function terminalObservation(chess: Chess, moves: readonly string[]): Observation | null {
  if (!chess.isGameOver()) return null;
  const score: Score = chess.isCheckmate() ? { kind: 'mate', winner: chess.turn() === 'w' ? 'b' : 'w', moves: 0 } : { kind: 'cp', value: 0 };
  const wdl: Wdl = score.kind === 'cp' ? [0, 1000, 0] : score.winner === 'w' ? [1000, 0, 0] : [0, 0, 1000];
  return { key: analysisKey(moves), fen: chess.fen(), depth: 99, lines: [{ score, depth: 99, move: null, pv: [], wdl }], terminal: true };
}

export function formatScore(score: Score): string {
  if (score.kind === 'mate') return `${score.winner === 'w' ? '' : '−'}M${score.moves}`;
  const pawns = Math.abs(score.value / 100).toFixed(1);
  return score.value === 0 ? '0.0' : `${score.value > 0 ? '+' : '−'}${pawns}`;
}

export function winPercent(cp: number): number {
  const bounded = Math.max(-1000, Math.min(1000, cp));
  return 100 / (1 + Math.exp(-0.00368208 * bounded));
}

export function whiteShare(score: Score, _wdl?: Wdl): number {
  if (score.kind === 'mate') return score.winner === 'w' ? 100 : 0;
  // Human-game-calibrated display curve; Stockfish self-play WDL is too steep for this UI.
  return winPercent(score.value);
}

function judgement(kind: 'blunder' | 'mistake' | 'inaccuracy', detail: string): Annotation {
  return { kind, symbol: kind === 'blunder' ? '??' : kind === 'mistake' ? '?' : '?!',
    label: kind === 'blunder' ? 'Blunder' : kind === 'mistake' ? 'Mistake' : 'Inaccuracy', detail };
}

function completesMatingLine(board: Chess, tail: readonly string[], winner: Color): boolean {
  for (const uci of tail) {
    if (board.isGameOver()) return false;
    board.move(uci);
  }
  return board.turn() !== winner && board.isCheckmate();
}

function exceptionalBest(assessment: MoveAssessment, first: AnalysisLine): Annotation | undefined {
  const {best, mover, move, played, afterFen} = assessment;
  const second = best.lines[1];
  if (!second?.move || second.move === move || first.depth !== best.depth || second.depth !== best.depth ||
      first.pv[0] !== move || played.pv[0] !== move || second.pv[0] !== second.move) return;
  const moverScore = (score: Score) => score.kind === 'cp' ? score.value * (mover === 'w' ? 1 : -1) :
    score.winner === mover ? Infinity : -Infinity;
  const top = moverScore(first.score), alternative = moverScore(second.score);
  if (top < -40 || moverScore(played.score) !== top || alternative > top ||
      first.score.kind === 'mate' && (first.score.moves <= 1 || played.score.kind !== 'mate' || played.score.moves !== first.score.moves)) return;

  const wins = top >= 180 && alternative <= 50;
  const saves = top >= -40 && alternative <= -200;
  const substantialGain = first.score.kind === 'cp' && second.score.kind === 'cp' &&
    winPercent(top) - winPercent(alternative) >= 15;
  const mateIn = first.score.kind === 'mate' && first.score.winner === mover &&
    !(second.score.kind === 'mate' && second.score.winner === mover) &&
    first.pv.length === 2 * first.score.moves - 1 ? first.score.moves : 0;
  const competitiveSacrifice = first.score.kind === 'cp' && top >= 0 && alternative < 220 && first.pv.length >= 3;
  if (!wins && !saves && !substantialGain && !mateIn && !competitiveSacrifice) return;

  try {
    const board = new Chess(best.fen);
    if (board.turn() !== mover || board.isGameOver()) return;
    const runnerUp = board.move(second.move);
    board.undo();
    const offer = board.move(move);
    if (board.fen() !== afterFen || assessment.key !== [best.key, offer.san].filter(Boolean).join(' ') ||
        board.isGameOver() || offer.promotion) return;
    const captureValue = offer.captured ? pieceValue[offer.captured] : 0;
    const offeredMaterial = pieceValue[offer.piece] - captureValue;
    if ((mateIn || competitiveSacrifice) && offeredMaterial >= 2) {
      const materialAfterOffer = board.board().flat().reduce((balance, piece) =>
        balance + (piece ? pieceValue[piece.type] * (piece.color === mover ? 1 : -1) : 0), 0);
      if (mateIn || materialAfterOffer - captureValue <= 2) {
        const forcedAcceptance = mateIn > 0 && board.moves().length === 1;
        const acceptance = board.move(first.pv[1]);
        if (acceptance.to === offer.to && acceptance.captured === offer.piece) {
          const followUp = board.move(first.pv[2]);
          const immediateRecovery = followUp.captured ? pieceValue[followUp.captured] : 0;
          if (!followUp.promotion && (offeredMaterial - immediateRecovery >= 2 || board.isCheckmate())) {
            if (mateIn && completesMatingLine(board, first.pv.slice(3), mover)) {
              const accept = forcedAcceptance ? `${acceptance.san} is forced.` : `${acceptance.san} accepts the sacrifice.`;
              const finish = mateIn === 2 ? `${followUp.san} delivers mate.` : `The sacrifice forces mate in ${mateIn} moves.`;
              return {symbol:'!!',kind:'brilliant',label:'Brilliant move',detail:`${accept} ${finish}`};
            }
            if (!mateIn) return {symbol:'!!',kind:'brilliant',label:'Brilliant move',
              detail:`${acceptance.san} accepts the sacrifice, and ${followUp.san} continues a sound line at depth ${best.depth}.`};
          }
        }
      }
    }
    if (captureValue <= 1 && (wins || saves || substantialGain)) {
      const detail = wins ? `The only move that kept a winning advantage in this comparison. The next choice was ${runnerUp.san}.` :
        saves ? `The only move that avoided a losing position in this comparison. The next choice was ${runnerUp.san}.` :
        `Keeps a much stronger position than ${runnerUp.san}, the next-best move.`;
      return {symbol:'!',kind:'great',label:'Great move',detail};
    }
  } catch { /* Inconsistent chess evidence cannot support an exceptional label. */ }
}

// Policy v3: Lichess's published cp-to-chances curve and researched severity thresholds.
// Their [-1,1] chance deltas .1/.2/.3 correspond to 5/10/15 percentage points, not 10/20/30.
export function annotateMove(assessment: MoveAssessment | undefined): Annotation | null {
  if (!assessment) return null;
  const { best, played, mover, move } = assessment;
  if (best.fen !== assessment.beforeFen || best.depth < 16 || played.depth !== best.depth || played.move !== move) return null;
  const first = best.lines[0];
  if (!first) return null;
  if (first.move === move) return exceptionalBest(assessment, first) ??
    { symbol: '★', label: 'Best move', kind: 'best', detail: `Engine’s first choice · depth ${best.depth}` };
  const sign = mover === 'w' ? 1 : -1;
  if (first.score.kind === 'cp' && played.score.kind === 'cp') {
    const loss = Math.max(0, winPercent(first.score.value * sign) - winPercent(played.score.value * sign));
    const detail = `${loss.toFixed(1)} winning-chance points lost · same-position comparison · depth ${best.depth}`;
    if (loss >= 15 - 1e-9) return judgement('blunder', detail);
    if (loss >= 10 - 1e-9) return judgement('mistake', detail);
    if (loss >= 5 - 1e-9) return judgement('inaccuracy', detail);
    return null;
  }
  if (first.score.kind === 'cp' && played.score.kind === 'mate' && played.score.winner !== mover) {
    const previous = first.score.value * sign;
    return judgement(previous < -999 ? 'inaccuracy' : previous < -700 ? 'mistake' : 'blunder', 'Allows a forced mate');
  }
  if (first.score.kind === 'mate' && first.score.winner === mover) {
    if (played.score.kind === 'cp') {
      return { kind: 'miss', symbol: '×', label: 'Miss', detail: 'Misses a forced mating sequence' };
    }
    if (played.score.winner !== mover) return judgement('blunder', 'Turns a forced win into a forced loss');
  }
  return null; // Same-side mate distances are not auto-graded.
}

// A narrow finite-depth swing should not become a confident ?? without a second search.
export function needsBlunderConfirmation(assessment:MoveAssessment):boolean {
  const first=assessment.best.lines[0];
  if(assessment.best.depth>=20 || first?.score.kind!=='cp' || first.move===assessment.move || assessment.played.score.kind!=='cp' || annotateMove(assessment)?.kind!=='blunder')return false;
  const sign=assessment.mover==='w' ? 1:-1;
  return winPercent(first.score.value*sign)-winPercent(assessment.played.score.value*sign)<25;
}

export function annotationsFor(moves: readonly string[], assessments: ReadonlyMap<string, MoveAssessment>): Map<number, Annotation> {
  const chess = replay(moves);
  const result = new Map<number, Annotation>();
  for (const [index, move] of chess.history({ verbose: true }).entries()) {
    const assessment = assessments.get(analysisKey(moves.slice(0, index + 1)));
    if (assessment?.beforeFen !== move.before || assessment.afterFen !== move.after || assessment.move !== move.lan || assessment.mover !== move.color || assessment.best.key !== analysisKey(moves.slice(0, index))) continue;
    const annotation = annotateMove(assessment);
    if (annotation) result.set(index, annotation);
  }
  return result;
}
