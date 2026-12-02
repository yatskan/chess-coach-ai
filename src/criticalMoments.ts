import {Chess,type Move} from 'chess.js';
import {analysisKey,annotateMove,formatScore,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';import {replay} from './game';
import {absolutePins,inspectTactic,tacticLead,tacticLine,pieceNames,type TacticEvidence} from './tacticalEvidence';import {candidateIdea} from './positionCoach';
export interface CriticalMoment {label:string;grade:string;lead:string;details:string[];comparison:string;loss:number}
export function errorGrade(moves:readonly string[],assessment:MoveAssessment|undefined){
 if(!qualifiedAssessment(moves,assessment))return null;
 const grade=annotateMove(assessment);
 return grade&&['inaccuracy','mistake','blunder','miss'].includes(grade.kind)?grade:null;
}
export function criticalMoment(moves:readonly string[],assessment:MoveAssessment|undefined,reveal=false,checked?:TacticEvidence|null):CriticalMoment|null {
 const grade=errorGrade(moves,assessment);if(!grade)return null;
 const a=assessment!,best=a.best.lines[0],sign=a.mover==='w'?1:-1;
 const loss=best.score.kind==='cp'&&a.played.score.kind==='cp'?(best.score.value-a.played.score.value)*sign:best.score.kind==='mate'||a.played.score.kind==='mate'?300:0;
 if(best.move===a.move)return null;
 const path=replay(moves),move=path.history({verbose:true}).at(-1)!,owner=move.color==='w'?'White':'Black',beneficiary=move.color==='w'?'Black':'White';
 const label=`${Math.ceil(moves.length/2)}${moves.length%2 ? '.':'...'}${move.san}`,facts=checked===undefined?inspectTactic(a):checked;
 if(checked===null)return null;
 let lead=facts && tacticLead(facts);const details:string[]=[];
 const rookAttack=facts && best.move && rookQueenAttack(facts,best.move);
 if(rookAttack){lead=rookAttack.lead;details.push(...rookAttack.details);}
 const pawnAttack=best.move && pawnBeforeCastle(move,best.move);
 if(pawnAttack){lead=pawnAttack.lead;details.push(pawnAttack.detail);}
 // A central exchange can leave a pawn controlling the natural square of an undeveloped knight.
 // Require the actual checked sequence and the stronger development move; do not infer a won pawn.
 try{
  const line=replay(moves),sequence=(facts?.steps.slice(0,3).map(step=>step.lan) ?? []).map(uci=>line.move(uci));
  const [capture,recapture,pawn]=sequence,better=replay(moves.slice(0,-1)).move(best.move!);
  const knight=replay(moves).board().flat().find(p=>p?.color===move.color&&p.type==='n'&&p.square===better.from);
  if(move.piece==='p'&&!move.captured&&capture?.captured==='p'&&capture.to===move.to&&recapture?.captured&&recapture.to===move.to&&pawn?.piece==='p'&&pawn.captured&&pawn.to===move.to&&knight&&better.piece==='n'&&knight.square[1]===(move.color==='w'?'1':'8')&&line.attackers(better.to,pawn.color).includes(pawn.to)){
   lead=`${label} allows ${beneficiary} to exchange in the center before ${owner} has developed the knight on ${better.from}.`;
   details.push(`After this possible central exchange, ${beneficiary} can reach ${pawn.to} with a pawn. From there it controls ${better.to}, the square that ${owner}’s knight could have developed to first. That is a concrete gain of space and restriction, rather than a reason to assume every capture wins a pawn permanently.`);
  }
 }catch{/* An incomplete or illegal continuation supplies no structural claim. */}
 if(facts && !facts.mate && !facts.missedMate && best.move && !details.length){
  const blockedLine=blockedLineComparison(facts,best.move);
  if(blockedLine){
   lead=blockedLine.lead;
   details.push(blockedLine.detail);
  }
 }
 if(!lead && best.move && best.pv[0]===best.move){
  const comparison=centralExchangeTempo(move,best.pv);
  if(comparison){lead=comparison.lead;details.push(comparison.detail);}
 }
 if(!lead && facts?.consequences?.capture){
  const capture=facts.consequences.capture,prefix=facts.steps.slice(0,capture.index);
  const checks=prefix.filter(step=>step.color===facts.beneficiary&&step.check);
  const answering=prefix.filter(step=>step.color===facts.mover).every(step=>replayFromFenInCheck(step.beforeFen));
  if(capture.index>0&&checks.length>=2&&answering){
   lead=`${label} lets ${beneficiary} use checks against ${owner}’s king before capturing the ${pieceNames[capture.victim]} on ${capture.square}.`;
   details.push(`The king’s exposure makes the checks useful: ${beneficiary} can keep the initiative while bringing a piece into contact with the ${pieceNames[capture.victim]}. Check the exchanges after that capture as well; winning a queen may still require giving up other pieces.`);
  }
 }
 if(!lead)return null;
 if(!details.length && reveal){
  const cause=facts&&tacticLead(facts);if(cause&&cause!==lead)details.push(cause);
  const next=facts?.steps[0]?.lan;if(next){try{const idea=candidateIdea(moves,next);if(idea)details.push(idea);}catch{/* No unchecked illegal reply. */}}
 }
 if(loss>=250 && reveal && facts?.mate)details.push(`The checked continuation leads to mate in ${facts.mate.moves} for ${facts.mate.winner==='w'?'White':'Black'}. Moves that win material are insufficient unless they also prevent that attack.`);
 return {label,grade:grade&&['mistake','blunder','miss','inaccuracy'].includes(grade.kind)?grade.label:'Important opportunity',lead,details,comparison:`Stronger play: ${formatScore(best.score)} · played move: ${formatScore(a.played.score)} (White’s perspective, depth ${a.best.depth})`,loss};
}
export function momentFor(moves:readonly string[],assessments:ReadonlyMap<string,MoveAssessment>,reveal=false){return criticalMoment(moves,assessments.get(analysisKey(moves)),reveal);}

function replayFromFenInCheck(fen:string){try{return new Chess(fen).isCheck();}catch{return false;}}

function pawnBeforeCastle(played:Move,bestMove:string){
 if(!played.isKingsideCastle())return;
 const root=new Chess(played.before),better=root.move(bestMove);
 if(better.piece!=='p' || !['h4','h5'].includes(better.to) || better.captured)return;
 const castle=root.moves({verbose:true}).find(move=>move.isKingsideCastle());
 if(!castle)return;
 root.move(castle.lan);
 const check=root.moves({verbose:true}).find(move=>move.piece==='b' && move.captured==='p' && /^Bxh[27]\+$/.test(move.san));
 if(!check)return;
 const checked=new Chess(check.after);
 const kingTakes=checked.moves({verbose:true}).find(move=>move.piece==='k' && move.to===check.to);
 if(!kingTakes)return;
 const exposed=new Chess(kingTakes.after);
 const jump=exposed.moves({verbose:true}).find(move=>move.piece==='n' && /\+$/.test(move.san) &&
   exposed.attackers(move.to,better.color).includes(better.to));
 if(!jump)return;
 const result=new Chess(jump.after);
 const takes=result.moves({verbose:true}).find(move=>move.to===jump.to && move.captured==='n');
 const pawnReply=takes && new Chess(takes.after).moves({square:better.to,verbose:true}).find(move=>move.to===jump.to && /\+$/.test(move.san));
 if(!takes || !pawnReply)return;
 const opened=new Chess(pawnReply.after);
 const rookCheck=opened.attackers(check.to,better.color).some(square=>square[0]==='h' && opened.get(square)?.type==='r');
 if(!rookCheck)return;
 return {
  lead:`${played.san} moves the rook away from the h-file just when the h-pawn could join an attack.`,
  detail:`Playing ${better.san} first brings the h-pawn into the attack while the rook is still behind it. If the opponent castles, ${check.san} exposes the king. On ${kingTakes.san}, ${jump.san} gives check from a square supported by the h-pawn. If the opponent takes that knight with ${takes.san}, ${pawnReply.san} opens the h-file and the rook gives check.`,
 };
}

function rookQueenAttack(facts:TacticEvidence,bestMove:string){
 const [attack,retreat,take,recapture]=facts.steps;
 if(attack?.piece!=='r' || attack.captured || attack.check || retreat?.piece!=='q' ||
    take?.piece!=='r' || take.from===attack.to || take.to!==retreat.to || take.captured!=='q' ||
    recapture?.to!==take.to || recapture.captured!=='r')return;
 const afterAttack=new Chess(attack.afterFen);
 if(!afterAttack.attackers(retreat.from,attack.color).includes(attack.to) ||
    !afterAttack.attackers(take.to,take.color).includes(take.from) ||
    new Chess(attack.beforeFen).attackers(take.to,take.color).includes(take.from))return;
 const grab=afterAttack.moves({square:retreat.from,verbose:true}).find(move=>move.to===attack.to && move.captured==='r');
 const defender=grab && new Chess(grab.after).moves({verbose:true}).find(move=>move.to===attack.to && move.captured==='q');
 if(!grab || !defender)return;
 const side=attack.color==='w'?'White':'Black',opponent=attack.color==='w'?'Black':'White';
 const details=[
  `${attack.label} attacks the queen on ${retreat.from}. The ${pieceNames[defender.piece]} on ${defender.from} guards ${attack.to}, so ${grab.san} ${defender.san} costs ${opponent} the queen for a rook.`,
  `Moving the front rook also clears the ${take.from[0]}-file for the rook on ${take.from}. In the checked line ${tacticLine([retreat,take,recapture])}, that second rook takes the queen for a rook as well.`,
 ];
 const better=new Chess(facts.beforeFen).move(bestMove);
 if(better.piece==='q' && better.from===retreat.from &&
    new Chess(better.after).attackers(attack.from,better.color).includes(better.to)){
  details.push(`${better.san} is stronger because it moves the queen away from ${retreat.from} first and puts the rook on ${attack.from} under attack.`);
 }
 return {lead:`${facts.san} lets ${side} attack the queen with a protected rook. That attack also clears a path for the second rook.`,details};
}

function centralExchangeTempo(played:Move,pv:readonly string[]){
 if(played.piece!=='p' || played.captured || pv.length<5)return;
 const alternative=new Chess(played.before);
 let line:Move[];
 try{line=pv.slice(0,5).map(uci=>alternative.move(uci));}catch{return;}
 const [better,recapture,trade,queen,knight]=line;
 if(better.piece!=='p' || better.captured!=='p' || recapture.piece!=='p' || recapture.captured!=='p' ||
    !/^[de][45]$/.test(better.to) || recapture.to!==better.to ||
    trade.piece!=='b' || trade.captured!=='n' || queen.piece!=='q' || queen.captured!=='b' || queen.to!==trade.to ||
    knight.piece!=='n' || knight.captured!=='p' || knight.to!==better.to ||
    !alternative.attackers(queen.to,played.color).includes(knight.to))return;
 const after=new Chess(played.after);
 for(const defense of after.moves({verbose:true})){
  if(defense.piece!=='b' || defense.captured)continue;
  const answer=new Chess(defense.after).moves({square:trade.from,verbose:true}).find(move=>move.lan===trade.lan);
  if(!answer)continue;
  const takes=new Chess(answer.after).moves({square:defense.to,verbose:true}).find(move=>move.to===trade.to && move.captured==='b');
  if(!takes)continue;
  const opponent=played.color==='w'?'Black':'White';
  return {
   lead:`${better.san} first gives the knight a chance to take on ${knight.to} with an attack on the queen. ${played.san} gives ${opponent} time to change how they recapture on ${trade.to}.`,
   detail:`After ${better.san} ${recapture.san} ${trade.san} ${queen.san}, ${knight.san} takes the pawn and attacks the queen on ${queen.to}. After ${played.san}, ${opponent} can play ${defense.san}, so ${answer.san} can be met by ${takes.san} with the bishop.`,
  };
 }
}

function blockedLineComparison(facts:TacticEvidence,bestMove:string){
 const [reply,answer,checkingCapture]=facts.steps;
 if(!reply)return;
 const alternative=new Chess(facts.beforeFen),better=alternative.move(bestMove);
 const jump=new Chess(facts.afterFen).moves({verbose:true}).find(move=>move.piece==='n' && move.to===better.to && !move.captured);
 if(!jump)return;
 const board=new Chess(jump.after);
 const queen=board.board().flat().find(piece=>piece?.color===facts.mover && piece.type==='q' && board.attackers(piece.square,jump.color).includes(jump.to));
 if(!queen || absolutePins(board,jump.color).some(pin=>pin.square===jump.to))return;
 const blocker=board.get(facts.to);
 if(blocker?.color!==facts.mover)return;

 const currentAttackers=board.attackers(jump.to,facts.mover);
 // Removing only the moved piece must restore the same attack the original position had.
 board.remove(facts.to);
 const originalAttackers=new Chess(facts.beforeFen).attackers(jump.to,facts.mover);
 const attacker=board.attackers(jump.to,facts.mover).find(square=>originalAttackers.includes(square) && !currentAttackers.includes(square));
 if(!attacker)return;

 const knightCapture=alternative.moves({square:jump.from,verbose:true}).find(move=>move.to===jump.to && move.captured);
 if(!knightCapture)return;
 alternative.move(knightCapture.lan);
 const recapture=alternative.moves({square:attacker,verbose:true}).find(move=>move.to===jump.to && move.captured==='n');
 if(!recapture)return;

 let attack='';
 if(reply.piece==='q' && checkingCapture?.piece==='q' && checkingCapture.from===reply.to && checkingCapture.captured==='p' && checkingCapture.check){
  const kingAttack=new Chess(checkingCapture.afterFen);
  const support=kingAttack.attackers(checkingCapture.to,jump.color).find(square=>kingAttack.get(square)?.type==='b');
  if(support)attack=` The king is also exposed. In ${tacticLine([reply,answer,checkingCapture])}, the bishop on ${support} backs up the queen’s capture on ${checkingCapture.to}.`;
 }
 if(reply.lan!==jump.lan && !attack)return;

 const side=facts.mover==='w'?'White':'Black',opponent=facts.beneficiary==='w'?'White':'Black';
 const jumpLabel=`${jump.before.split(' ')[5]}${jump.color==='w'?'.':'...'}${jump.san}`;
 return {
  lead:`${facts.san} blocks ${side}’s ${pieceNames[recapture.piece]} on ${attacker}, giving ${opponent}’s knight a jump that attacks the queen on ${queen.square}.`,
  detail:`The ${pieceNames[recapture.piece]} used to control ${jump.to}. With ${side}’s own ${pieceNames[blocker.type]} in the way on ${facts.to}, ${opponent} can play ${jumpLabel} and gain time if the queen moves.${attack} ${better.san} keeps the line open. If ${opponent} answers ${knightCapture.san}, ${recapture.san} trades off the attacking knight and keeps the queen in place.`,
 };
}
