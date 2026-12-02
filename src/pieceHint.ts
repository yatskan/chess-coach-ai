import type {Color,PieceSymbol,Square} from 'chess.js';
import {analysisKey,type Observation} from './analysis';
import {replay} from './game';

export function pieceHintColor(question:string,learner:Color):Color {
  const side=/\b(white|black)(?:(?:['’]s) (?:pieces?|pawns?)| (?:should |could |can )?move\b)/i.exec(question)?.[1]?.toLowerCase();
  return side==='white' ? 'w':side==='black' ? 'b':learner;
}

export function checkedPieceHint(moves:readonly string[],learner:Color,observation?:Observation):{square:Square;piece:PieceSymbol}|undefined {
  const board=replay(moves),line=observation?.lines[0];
  if(board.turn()!==learner || board.isGameOver() || !observation || observation.key!==analysisKey(moves) ||
    observation.fen!==board.fen() || observation.terminal || observation.depth<16 ||
    !line?.move || line.depth!==observation.depth || line.pv[0]!==line.move)return;
  try {
    const first=board.move(line.move);
    for(const uci of line.pv.slice(1))board.move(uci);
    return {square:first.from,piece:first.piece};
  } catch { /* Incomplete or invalid evidence supplies no hint. */ }
}
