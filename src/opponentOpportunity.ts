import {Chess,type Color,type Square} from 'chess.js';
import {annotateMove,type Annotation,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {errorExplanation} from './errorExplanation';
import {replay} from './game';
import {candidateIdea} from './positionCoach';
import {inspectTactic,pieceNames,type TacticStep} from './tacticalEvidence';
import type {SecuredPawn} from './consequences';
import type {KingDecoy} from './kingDecoy';

interface OpponentOpportunity {
  grade: Annotation;
  hint: string;
  followUp: string;
  afterFen: string;
  suggestion?: TacticStep;
  pawn?: SecuredPawn;
  decoy?: KingDecoy;
  idea?: string;
}

export function opponentOpportunity(moves:readonly string[],human:Color,assessment?:MoveAssessment):OpponentOpportunity|null {
  if (!assessment || assessment.mover===human || !qualifiedAssessment(moves,assessment)) return null;
  const grade=annotateMove(assessment);
  if(!grade || !['blunder','mistake','inaccuracy'].includes(grade.kind))return null;
  const facts=inspectTactic(assessment);
  const suggestion=facts?.steps[0];
  const explanation=errorExplanation(moves,assessment,human,facts);
  if(grade.kind!=='blunder' && (!explanation || !suggestion))return null;
  const pawn=facts?.consequences?.securedPawn,decoy=facts?.consequences?.kingDecoy;
  const pieceClue=suggestion && `Look at your ${pieceNames[suggestion.piece]} on ${suggestion.from}. What could it threaten?`;
  const hint=(explanation?.reply ? explanation.hint:explanation?.lead) || (suggestion?.check ? 'Look for a forcing check. The engine found a stronger continuation starting with check.' :
    suggestion?.captured ? `Look for a capture of the ${pieceNames[suggestion.captured]} on ${suggestion.to}.` :
    suggestion ? 'The engine found a much stronger continuation after this move. I don’t have a concrete explanation for the difference yet.' :
    'The engine rated this move much worse than the available alternative. I don’t have a checked reply to show.');
  const followUp=pawn && suggestion
    ? `Look at your ${suggestion.from[0]}-pawn. Where could it go to defend the pawn on ${pawn.square}?`
    : explanation?.followUp ?? (explanation?.hint && explanation.hint!==explanation.lead ? explanation.hint : pieceClue ?? hint);
  return {grade,hint,followUp,afterFen:assessment.afterFen,suggestion,pawn,decoy,idea:explanation?.reply};
}

const pieceValue={p:1,n:3,b:3,r:5,q:9,k:0};

export function pawnDefenseOutcome(board:Chess,square:Square,preferredCapture?:string):{secured:boolean;text:string}|undefined {
  const move=board.history({verbose:true}).at(-1)!;
  const defended=board.get(square);
  if (defended?.type!=='p' || defended.color!==move.color || !board.attackers(square,move.color).includes(move.to)) return;
  // A defender can be exchanged off. Check the direct captures on the contested square.
  const captures=board.moves({verbose:true}).filter(candidate=>candidate.to===square && candidate.captured==='p' && candidate.piece!=='p');
  let example:string|undefined;
  for (const capture of captures) {
    const reply=new Chess(capture.after).moves({square:move.to,verbose:true})
      .find(candidate=>candidate.to===square && candidate.captured===capture.piece);
    if (!reply) return {secured:false,text:`${move.san} adds a defender to ${square}. After ${capture.san}, that defender cannot legally recapture.`};
    const trade=new Chess(reply.after).moves({verbose:true}).find(candidate=>candidate.to===square && candidate.captured===reply.piece);
    if (trade && pieceValue[capture.piece]<=1+pieceValue[reply.piece]) {
      return {secured:false,text:`${move.san} adds a defender to ${square}. In ${capture.san} ${reply.san} ${trade.san}, the exchange still costs you the pawn.`};
    }
    if (!example || capture.san===preferredCapture) {
      example=`If ${capture.san}, you can answer ${reply.san} and take their ${pieceNames[capture.piece]}.`;
    }
  }
  if (example) return {secured:true,text:`${move.san} protects the pawn on ${square} with your ${pieceNames[move.piece]} on ${move.to}. ${example}`};
}

export function opponentOpportunityResponse(moves:readonly string[],opportunity:OpponentOpportunity,assessment?:MoveAssessment):string|null {
  if (!assessment || assessment.beforeFen!==opportunity.afterFen || !qualifiedAssessment(moves,assessment)) return null;
  const board=replay(moves),move=board.history({verbose:true}).at(-1)!;
  const grade=annotateMove(assessment);
  const pawnIdea=opportunity.pawn && pawnDefenseOutcome(board,opportunity.pawn.square,opportunity.pawn.recapture);
  const found=move.lan===opportunity.suggestion?.lan;
  const idea=pawnIdea?.text ?? (found && (opportunity.decoy || opportunity.idea) ? replyIdea(moves.slice(0,-1),opportunity) : candidateIdea(moves.slice(0,-1),move.lan));
  const error=grade && ['blunder','mistake','miss','inaccuracy'].includes(grade.kind);
  if (error) {
    const cause=errorExplanation(moves,assessment,move.color)?.lead;
    const verdict=grade.kind==='miss' ? `${move.san} missed a stronger opportunity.` : `${move.san} was ${grade.kind==='inaccuracy'?'an':'a'} ${grade.label.toLowerCase()}.`;
    const connection=pawnIdea?.text ?? 'The engine found a stronger way to use the opportunity.';
    return [verdict,connection,cause].filter(Boolean).join(' ');
  }
  if (pawnIdea?.secured || !pawnIdea && found) {
    return `Exactly! ${idea ?? `${move.san} takes the opportunity from the computer’s last move.`}`;
  }
  const connection=opportunity.pawn ? `The hint was about securing the pawn on ${opportunity.pawn.square}.` : 'The engine also found a different way to use the opportunity.';
  return [`${move.san} is a sound reply.`,idea,connection].filter(Boolean).join(' ');
}

export function replyIdea(moves:readonly string[],opportunity:OpponentOpportunity):string|undefined {
  const move=opportunity.suggestion;
  if (!move) return;
  if(opportunity.idea)return opportunity.idea;
  const decoy=opportunity.decoy;
  if (decoy) {
    const board=new Chess(move.afterFen);
    const reply=board.moves().length===1
      ? `The king has to take on ${decoy.acceptance.to}.`
      : `If the king takes on ${decoy.acceptance.to}, it steps out of shelter.`;
    return `${move.label} offers your ${pieceNames[move.piece]} with check. ${reply} Your ${pieceNames[decoy.check.piece]} can then check the exposed king and gain time to attack the queen on ${decoy.capture.to}.`;
  }
  const pawn=opportunity.pawn;
  return (pawn && pawnDefenseOutcome(replay([...moves,move.san]),pawn.square,pawn.recapture)?.text) ??
    candidateIdea(moves,move.lan) ?? `Start with ${move.label} and look at how the other side can reply.`;
}
