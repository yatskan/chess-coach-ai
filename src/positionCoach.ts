import {asksAboutCurrentPosition,asksForPlan} from './positionIntent';
import {asksForBetterAlternative} from './coachIntent';
import {comparedCoachRecommendation} from './coachTarget';
import {revealedAttack,materialPositionText,kingPawnBlockade,exposedKingPlans} from './positionPlan';
import {coachPositionContext} from './coachPositionContext';
import {refersToPlayedLine} from './playedLineIntent';
import {Chess,type Color,type PieceSymbol,type Square} from 'chess.js';
import {analysisKey,formatScore,type Observation} from './analysis';
import {replay} from './game';
import {queenPins} from './exchangeLesson';
import {positionGuidance,structuralCandidate} from './positionHints';
import {learningFor,changeLearning,learningRequest,type PositionLearning} from './positionLearning';

export interface PositionChoice {key:string;fen:string;move:string;san:string;idea?:string;score:string}
export interface PositionBrief {
  title:string;intro:string;notes:string[];choices:PositionChoice[];prompts:string[];
  state:'checking'|'ready'|'unavailable'|'terminal';
  hintStep:number;hintAvailable:boolean;showMoves:boolean;showScores:boolean;learner?:Color;opponentTurn:boolean;
}
const names:Record<PieceSymbol,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const side=(color:Color)=>color==='w' ? 'White':'Black';
const other=(color:Color):Color=>color==='w' ? 'b':'w';
const plain=(san:string)=>san.replace(/[+#!?]/g,'');

function capturesFrom(board:Chess,square:Square,color:Color) {
  const fields=board.fen().split(' ');fields[1]=color;fields[3]='-';
  return new Chess(fields.join(' ')).moves({square,verbose:true}).filter(move=>move.captured);
}
export function candidateIdea(moves:readonly string[],uci:string):string|undefined {
  const before=replay(moves),board=replay(moves),move=board.move(uci);
  const owner=side(move.color),opponent=side(other(move.color));
  if(before.isCheck()) {
    if(move.captured)return `${move.san} captures the ${names[move.captured]} while answering the check.`;
    if(move.piece==='k')return `${move.san} moves the king out of check.`;
    if(move.piece==='q') {
      const trade=board.moves({verbose:true}).find(reply=>reply.to===move.to && reply.piece==='q' && reply.captured==='q');
      const bishop=trade && new Chess(trade.after).moves({verbose:true}).find(reply=>
        reply.to===move.to && reply.captured==='q' && reply.piece==='b' && reply.from[1]===(move.color==='w' ? '1':'8'));
      if(trade && bishop)return `${move.san} blocks the check and offers a queen trade. If ${opponent} plays ${trade.san}, ${bishop.san} recaptures and develops the bishop.`;
    }
    return `${move.san} answers the check by blocking the attack on the king.`;
  }
  if(move.captured)return `${move.san} takes ${opponent}’s ${names[move.captured]} on ${move.to}${board.isCheck() ? ' with check':''}.`;
  if(board.isCheck())return `${move.san} gives check, so ${opponent} must answer the attack on the king.`;
  if(move.isKingsideCastle() || move.isQueensideCastle())return `${move.san} moves the king off the e-file and brings the rook toward the central files.`;
  const released=queenPins(before,move.color).find(pin=>board.get(pin.queen)?.type==='q' && board.get(pin.square)?.color===move.color && !queenPins(board,move.color).some(next=>next.square===pin.square && next.queen===pin.queen && next.attacker===pin.attacker));
  if(released)return `${move.san} breaks the pin on the ${names[released.piece]} on ${released.square} by shielding the queen on ${released.queen}.`;
  const revealed=revealedAttack(before,move.lan);
  if(revealed)return `${move.san} clears ${revealed.blockerSquare}, opening the line for the ${names[revealed.piece]} on ${revealed.square} to attack ${opponent}’s ${names[revealed.targetPiece]} on ${revealed.target}.`;
  const attacker=before.attackers(move.from,other(move.color)).find(square=>capturesFrom(before,square,other(move.color)).some(item=>item.to===move.from));
  if(attacker && !board.attackers(move.to,other(move.color)).length)return `${move.san} moves the ${names[move.piece]} away from the ${names[before.get(attacker)!.type]} on ${attacker} that attacks it.`;
  const attacks=capturesFrom(board,move.to,move.color).filter(item=>!before.attackers(item.to,move.color).includes(move.from));
  const target=attacks.find(item=>item.captured!=='p') ?? attacks[0];
  const developing=(move.piece==='b' || move.piece==='n') && move.from[1]===(move.color==='w' ? '1':'8');
  if(target) {
    const pin=queenPins(before,move.color).find(item=>item.attacker===target.to);
    if(pin)return `${move.san} attacks the ${names[pin.attackerPiece]} on ${pin.attacker}, which pins ${owner}’s ${names[pin.piece]} on ${pin.square} to the queen on ${pin.queen}.`;
    return `${move.san} ${developing ? `develops the ${names[move.piece]} and attacks`:move.piece==='p' && target.captured==='p' ? 'challenges':'attacks'} ${opponent}’s ${names[target.captured!]} on ${target.to}.`;
  }
  const retained=capturesFrom(board,move.to,move.color).find(item=>item.captured!=='p' && before.attackers(item.to,move.color).includes(move.from));
  if(retained)return `${move.san} keeps pressure on ${opponent}’s ${names[retained.captured!]} on ${retained.to} from the new ${move.piece==='b' ? 'diagonal':'square'}.`;
  const protectedPawn=board.board().flat().find(item=>item?.color===move.color && item.type==='p' && /^[de][45]$/.test(item.square) && board.attackers(item.square,move.color).includes(move.to) && !before.attackers(item.square,move.color).includes(move.from));
  if(protectedPawn)return `${move.san} ${developing ? `develops the ${names[move.piece]} and adds protection to`:'adds protection to'} the central pawn on ${protectedPawn.square}.`;
  const center=(['d4','e4','d5','e5'] as Square[]).filter(square=>board.attackers(square,move.color).includes(move.to) && !before.attackers(square,move.color).includes(move.from));
  if(developing && center.length)return `${move.san} develops the ${names[move.piece]} and adds control of ${center.join(' and ')}.`;
  if(move.piece==='p' && /^[de][45]$/.test(move.to)) {
    const opened=board.board().flat().find(item=>{
      if(item?.color!==move.color || item.type!=='b' || item.square[1]!==(move.color==='w' ? '1':'8'))return false;
      const legal=(position:Chess)=>{const fields=position.fen().split(' ');fields[1]=move.color;fields[3]='-';return new Chess(fields.join(' ')).moves({square:item.square}).length;};
      return legal(board)>legal(before);
    });
    return `${move.san} takes space in the center${opened ? ` and opens a diagonal for the bishop on ${opened.square}`:''}.`;
  }
  if(move.piece==='p') {
    const opened=board.board().flat().find(item=>{
      if(item?.color!==move.color || item.type!=='b' || item.square[1]!==(move.color==='w' ? '1':'8'))return false;
      const mobility=(position:Chess)=>{const fields=position.fen().split(' ');fields[1]=move.color;fields[3]='-';return new Chess(fields.join(' ')).moves({square:item.square}).length;};
      return mobility(board)>mobility(before);
    });
    if(opened)return `${move.san} opens a diagonal for ${owner}’s bishop on ${opened.square}.`;
  }
  if(move.piece==='p' && center.length)return `${move.san} contests the central ${center.length===1 ? 'square':'squares'} ${center.join(' and ')}.`;
  return undefined;
}

export function positionBrief(moves:readonly string[],human?:Color,observation?:Observation,error?:string,learning?:PositionLearning):PositionBrief {
  const board=replay(moves),color=board.turn(),terminal=board.isGameOver(),access=learningFor(analysisKey(moves),learning),hint=positionGuidance(moves,access.hintStep,observation);
  const title=terminal ? 'Game over':'Let’s take a look together';
  const intro=terminal ? board.isCheckmate() ? `${side(other(color))} has won by checkmate.`:'This position is drawn.':human ? color===human ? '':`${side(color)} to move — let’s prepare your response.`:`${side(color)} is to move in this position.`;
  const result:PositionBrief={title,intro,notes:terminal ? []:hint.notes,choices:[],prompts:terminal ? []:hint.prompts,state:terminal ? 'terminal':error ? 'unavailable':'checking',hintStep:access.hintStep,hintAvailable:hint.hintAvailable,showMoves:access.showMoves,showScores:access.showScores,learner:human,opponentTurn:!!human && color!==human};
  if(!terminal && result.opponentTurn){
    const last=board.history({verbose:true}).at(-1);
    result.notes=[last && last.color===human ? `After ${last.san}, let’s examine ${side(color)}’s replies so you can plan your continuation.`:`Let’s examine ${side(color)}’s options and what you would need to respond to.`];
    result.prompts=[`What should I watch for in ${side(color)}’s reply?`];
    const clues=[result.notes[0],`Look at ${side(color)}’s legal checks and captures against your pieces. Which would make you change your plan?`,`Before committing, compare a forcing reply from ${side(color)} with a quiet developing reply. What would you want your next move to achieve against each?`];
    result.notes=[clues[Math.min(2,access.hintStep)]];result.hintAvailable=access.hintStep<2;
  }
  if(terminal)return result;
  if(observation?.key!==analysisKey(moves) || observation.fen!==board.fen() || observation.depth<16)return result;
  for(const line of observation.lines.slice(0,2)) {
    if(line.depth!==observation.depth || !line.move || line.pv[0]!==line.move)continue;
    try {
      const checked=replay(moves),move=checked.move(line.move);
      for(const uci of line.pv.slice(1))checked.move(uci);
      result.choices.push({key:observation.key,fen:observation.fen,move:move.lan,san:move.san,idea:structuralCandidate(moves,move.lan,observation) ?? candidateIdea(moves,move.lan),score:access.showScores ? formatScore(line.score):''});
    }catch { /* A malformed source line never creates a suggested move. */ }
  }
  result.state=result.choices.length ? 'ready':'unavailable';
  if(!access.showMoves)result.choices=[];
  return result;
}
export function positionReply(moves:readonly string[],human?:Color,observation?:Observation,question='',learning?:PositionLearning):string {
  const action=learningRequest(question),key=analysisKey(moves);
  const access=action ? changeLearning(key,learning,action):learningFor(key,learning);
  const brief=positionBrief(moves,human,observation,undefined,access);
  const plan=asksForPlan(question) && brief.state!=='terminal';
  const tactical=plan && !brief.opponentTurn && exposedKingPlans(moves,observation);
  const guidance=tactical || brief.state==='terminal' || brief.opponentTurn ? undefined:positionGuidance(moves,access.hintStep,observation,question);
  if(tactical)return [brief.intro,...tactical,...brief.choices.map(choice=>choice.idea ?? `We can explore ${choice.san}.`)].filter(Boolean).join('\n\n');
  return [brief.intro,...(guidance?.notes ?? brief.notes),plan && !guidance?.includesMaterial?materialPositionText(moves,human):'',
    plan?kingPawnBlockade(moves,human):'',
    ...brief.choices.map(choice=>`${choice.idea ?? `We can explore ${choice.san}.`}${choice.score ? ` Evaluation: ${choice.score}.`:''}`),
    plan && !brief.choices.length?guidance?.prompts[0]:''].filter(Boolean).join(' ');
}
export interface PositionRequest {intent:'position'|'proposal';moves:string[];label:string}
export function positionRequest(question:string,moves:readonly string[]):PositionRequest|undefined {
  if(refersToPlayedLine(question) || asksForBetterAlternative(question) || comparedCoachRecommendation(question))return undefined;
  const clean=question.replace(/[*`_]/g,''),board=replay(moves),number=Number(board.fen().split(' ')[5]);
  if(/\b(?:was|were|played|last move|you said)\b/i.test(clean) && !/\b(?:thinking|considering|would|could|should|can I)\b/i.test(clean))return undefined;
  const proposed=/(?:\bwhy(?: not)?|\bwhat (?:about|if)|\bconsider(?:ing)?|\bplay(?:ing)?|\btry|\bidea (?:of|behind)|\bthink(?:ing)? (?:of|about))\s+(?:(\d+)(\.{1,3}|…)\s*)?([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?)(?!\w)/i.exec(clean) ?? /^(?:(\d+)(\.{1,3}|…)\s*)?([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?)(?=\s|$|[?!.,])/.exec(clean);
  if(proposed) {
    const numberedMatches=!proposed[1] || Number(proposed[1])===number && (proposed[2]==='.' ? board.turn()==='w':board.turn()==='b');
    const move=numberedMatches && board.moves({verbose:true}).find(move=>plain(move.san)===plain(proposed[3]));
    if(move)return {intent:'proposal',moves:[...moves,move.san],label:`Considering ${number}${board.turn()==='w' ? '.':'...'}${move.san}`};
  }
  if(asksAboutCurrentPosition(clean) || learningRequest(question) || /\b(?:what (?:should|can|could) I (?:play|do)|what do you (?:recommend|suggest)|what.*(?:ideas|candidates|plans)|what (?:now|next)|any ideas|help me|help.*(?:position|here)|(?:understand|explain|analyse|analyze|assess|evaluate) (?:this|the|my) position|my turn|how (?:should|can|do) I (?:continue|proceed)|how.*(?:deal with|respond to|answer|challenge|undermine)|suggest.*move|what is.*defending|how could.*(?:exchange|structure)|which (?:pieces|moves)|which pawn.*(?:advance|attack|challenge)|what should I watch for)\b/i.test(clean))
    return {intent:'position',moves:[...moves],label:coachPositionContext(moves).label};
  return undefined;
}
