import {replay} from './game';
import {analysisKey} from './analysis';
import {moveLabel} from './coachTarget';

// A question keeps its submission prefix, even after play or history navigation.
export function coachPositionContext(moves:readonly string[]){
 const board=replay(moves),turn=board.turn()==='w'?'White':'Black';
 return {key:analysisKey(moves),fen:board.fen(),ply:moves.length,round:Math.ceil(moves.length/2),label:`${moves.length?`After ${moveLabel(moves)}`:'Starting position'} · ${turn} to move`};
}
