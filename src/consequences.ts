import {inspectCentralTempo,type CentralTempo} from './centralTempo';
import {inspectKingDecoy,type KingDecoy} from './kingDecoy';
import {Chess,type Color,type PieceSymbol,type Square} from 'chess.js';
import type {TacticEvidence,TacticStep} from './tacticalEvidence';

const values:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
export interface MaterialConsequence {
  victim:PieceSymbol;origin:Square;square:Square;index:number;gain:number;
  movedPiece:boolean;abandonedDefender?:Square;
  blockedDefender?:{square:Square;piece:PieceSymbol};
}
export interface SecuredPawn {
  square:Square;defender:Square;recapture:string;reply:string;extraPawn:boolean;
}
export interface ForkPreparation {
  checkIndex:number;captureIndex:number;king:Square;capturePiece?:PieceSymbol;
  prevention?:{move:string;square:Square;capture:string};
  support?:{pawn:Square;capture:string;recapture:string};
}
export interface CheckingFork {attacker:PieceSymbol;target:Square;piece:PieceSymbol;preparation?:ForkPreparation}
export interface QueenRecapture {capture:string;recapture:string;development:string;queen:Square;from:Square;to:Square}
export interface BlockedKnightChallenge {
  knight:Square;support:Square;supportMove:string;pawn:Square;challenge:string;
  recovery?:{line:string[];square:Square};exchange?:string[];
}
export interface MissedPawnRecovery {pawn:Square;recovery:string;from:Square;capture:string;reply:string;square:Square;check:boolean;pawnLead:number}
export interface Consequences {centralTempo?:CentralTempo;missedPawnRecovery?:MissedPawnRecovery;blockedKnightChallenge?:BlockedKnightChallenge;capture?:MaterialConsequence;securedPawn?:SecuredPawn;checkingFork?:CheckingFork;queenRecapture?:QueenRecapture;kingDecoy?:KingDecoy}
function balance(board:Chess,color:Color) {
  return board.board().flat().reduce((sum,item)=>sum+(item ? values[item.type]*(item.color===color ? 1:-1):0),0);
}
// Close the immediate capture/recapture sequence before calling anything a gain.
function captureGain(steps:readonly TacticStep[],index:number):number {
  // Count the whole contiguous exchange, including captures before this recapture.
  // Otherwise ...Bxf3 Bxf3 falsely turns White's recapture into a won bishop.
  let start=index;while(start>0 && steps[start-1].captured)start--;
  let end=index;while(steps[end+1]?.captured)end++;
  return steps[end].gain-(steps[start-1]?.gain ?? 0);
}

export function inspectConsequences(evidence:TacticEvidence,bestPv:readonly string[]):Consequences {
  const result:Consequences={};
  try {
    const materialCaptures:MaterialConsequence[]=[];
    const initial=new Chess(evidence.afterFen),origins=new Map<Square,{origin:Square;piece:PieceSymbol;color:Color}>();
    for(const item of initial.board().flat())if(item)origins.set(item.square,{origin:item.square,piece:item.type,color:item.color});
    // Track identities: a bishop that retreats can still be the piece later lost.
    for(const [index,step] of evidence.steps.entries()) {
      const victim=origins.get(step.to),moving=origins.get(step.from);
      if(index<6 && step.color===evidence.beneficiary && step.captured && victim?.color===evidence.mover) {
        const gain=captureGain(evidence.steps,index),before=new Chess(evidence.beforeFen);
        const movedPiece=victim.origin===evidence.to;
        const original=before.get(victim.origin);
        const abandonedDefender=!movedPiece && original?.color===evidence.mover && original.type===victim.piece && before.attackers(victim.origin,evidence.mover).includes(evidence.from) &&
          !initial.attackers(victim.origin,evidence.mover).includes(evidence.to) ? evidence.from:undefined;
        const replyBoard=new Chess(step.afterFen);
        // An engine line may delay an available recapture. That is not proof of
        // a free piece: the learner may choose the immediate equal recapture.
        const equalRecapture=replyBoard.moves({verbose:true}).some(reply=>reply.to===step.to&&reply.captured&&
          balance(new Chess(reply.after),evidence.beneficiary)<=balance(new Chess(step.beforeFen),evidence.beneficiary));
        if(gain>0 && !equalRecapture) {
          let blockedDefender:MaterialConsequence['blockedDefender'];
          if(index===0 && !movedPiece) {
            // Remove just the new blocker to verify that it cuts an existing line of defense.
            const open=new Chess(step.afterFen);
            open.remove(evidence.to);
            const defenders=replyBoard.attackers(step.to,evidence.mover);
            const square=before.attackers(step.to,evidence.mover).find(square=>
              square!==evidence.from && !defenders.includes(square) && open.attackers(step.to,evidence.mover).includes(square));
            if(square)blockedDefender={square,piece:before.get(square)!.type};
          }
          const consequence={victim:victim.piece,origin:victim.origin,square:step.to,index,gain,movedPiece,abandonedDefender,blockedDefender};
          materialCaptures.push(consequence);
          if(!result.capture || !result.capture.blockedDefender && (movedPiece || abandonedDefender))result.capture=consequence;
        }
      }
      if(step.captured==='p' && !victim)origins.delete(`${step.to[0]}${step.from[1]}` as Square);
      if(step.piece==='k' && Math.abs(step.to.charCodeAt(0)-step.from.charCodeAt(0))===2) {
        const from=`${step.to[0]==='g' ? 'h':'a'}${step.from[1]}` as Square,to=`${step.to[0]==='g' ? 'f':'d'}${step.from[1]}` as Square,rook=origins.get(from);
        origins.delete(from);if(rook)origins.set(to,rook);
      }
      origins.delete(step.from);origins.delete(step.to);if(moving)origins.set(step.to,{...moving,piece:new Chess(step.afterFen).get(step.to)?.type ?? step.piece});
    }
    const first=evidence.steps[0];
    const moved=initial.get(evidence.to);
    if(!evidence.mate&&!evidence.missedMate&&moved?.type==='p'&&/^[de][45]$/.test(evidence.to)&&evidence.from[1]===(evidence.mover==='w'?'2':'7')){
      // A legal illustration, not a claim that the queen recapture is forced.
      for(const take of initial.moves({verbose:true}).filter(move=>move.to===evidence.to&&move.piece==='p'&&move.captured==='p')){
        const afterTake=new Chess(take.after),recapture=afterTake.moves({verbose:true}).find(move=>move.to===take.to&&move.piece==='q'&&move.captured==='p');
        if(!recapture)continue;
        const afterQueen=new Chess(recapture.after),development=afterQueen.moves({verbose:true}).find(move=>move.piece==='n'&&move.from[1]===(move.color==='w'?'1':'8')&&new Chess(move.after).attackers(recapture.to,move.color).includes(move.to));
        if(development){result.queenRecapture={capture:take.san,recapture:recapture.san,development:development.san,queen:recapture.to,from:development.from,to:development.to};break;}
      }
    }
    // A checking fork can follow quiet preparation. Match the checking piece
    // to both attacks and the actual capture after the king's response.
    for(const capture of materialCaptures) {
      const index=capture.index-2,check=evidence.steps[index],take=evidence.steps[capture.index];
      if(!check?.check || check.color!==evidence.beneficiary)continue;
      const checked=new Chess(check.afterFen),response=evidence.steps[index+1];
      const king=checked.board().flat().find(piece=>piece?.color===evidence.mover && piece.type==='k');
      if(!king || !checked.attackers(king.square,evidence.beneficiary).includes(check.to))continue;
      const threatened=checked.board().flat().filter(piece=>piece?.color===evidence.mover && piece.type!=='k' && piece.type!=='p' && checked.attackers(piece.square,evidence.beneficiary).includes(check.to));
      const target=take.from===check.to && take.piece===check.piece ? threatened.find(piece=>piece?.square===capture.origin) :
        response?.captured===check.piece && response.to===check.to && take.to===check.to && take.captured===response.piece ? threatened.sort((a,b)=>values[b!.type]-values[a!.type])[0]:undefined;
      if(!target)continue;
      const fork:CheckingFork={attacker:check.piece,target:target.square,piece:target.type};
      if(index>0 && first) {
        const preparation:ForkPreparation={checkIndex:index,captureIndex:capture.index,king:king.square};
        if(take.from!==check.to || take.piece!==check.piece)preparation.capturePiece=take.captured;
        if(bestPv[0]) {
          const alternative=new Chess(evidence.beforeFen),best=alternative.move(bestPv[0]);
          if(best.piece==='p' && alternative.attackers(first.to,evidence.mover).includes(best.to)) {
            try {
              alternative.move(first.lan);
              const reply=alternative.moves({square:best.to,verbose:true}).find(move=>move.to===first.to && move.captured===first.piece);
              if(reply)preparation.prevention={move:`${evidence.beforeFen.split(' ')[5]}${evidence.mover==='w'?'.':'...'}${best.san}`,square:first.to,capture:reply.san};
            } catch {/* The alternative need not allow the same approach. */}
          }
        }
        const queenCapture=checked.moves({verbose:true}).find(move=>move.to===check.to && move.piece==='q' && move.captured===check.piece);
        if(queenCapture) {
          const recapture=new Chess(queenCapture.after).moves({verbose:true}).find(move=>move.to===check.to && move.piece==='p' && move.captured==='q');
          if(recapture)preparation.support={pawn:recapture.from,capture:queenCapture.san,recapture:recapture.san};
        }
        fork.preparation=preparation;
      }
      result.checkingFork=fork;break;
    }
    if(result.checkingFork)delete result.queenRecapture;
    if(first?.piece==='p' && /^[de][45]$/.test(first.to) && !first.captured && !first.check && moved?.type==='b' && bestPv[0] && !evidence.mate && !evidence.missedMate) {
      // Compare the actual bishop attack with the engine's pawn challenge.
      // The bishop must physically block that pawn; the reply must newly
      // support the very same knight. A score swing alone proves none of this.
      const before=new Chess(evidence.beforeFen),best=before.move(bestPv[0]);
      const blockedSquare=`${best.from[0]}${Number(best.from[1])+(evidence.mover==='w'?1:-1)}`;
      if(best.piece==='p' && !best.captured && /^[de][27]$/.test(best.from) && blockedSquare===evidence.to && initial.get(best.from)?.type==='p') {
        const supported=new Chess(first.afterFen);
        const knight=initial.board().flat().find(item=>item?.type==='n' && item.color===evidence.beneficiary &&
          initial.attackers(item.square,evidence.mover).includes(evidence.to) && before.attackers(item.square,evidence.mover).includes(best.to) &&
          !initial.attackers(item.square,evidence.beneficiary).includes(first.from) && supported.attackers(item.square,evidence.beneficiary).includes(first.to));
        if(knight) {
          const idea:BlockedKnightChallenge={knight:knight.square,support:first.to,supportMove:first.san,pawn:best.from,challenge:best.san};
          const exchange=supported.moves({verbose:true}).find(move=>move.from===evidence.to && move.to===knight.square && move.captured==='n');
          const recapture=exchange && new Chess(exchange.after).moves({verbose:true}).find(move=>move.from===first.to && move.to===knight.square && move.captured==='b');
          // A pinned pawn's geometric attack is not usable protection.
          if(exchange && recapture) {
            idea.exchange=[exchange.san,recapture.san];
            if(bestPv[1] && bestPv[2]) {
              const retreat=before.move(bestPv[1]),recovery=before.move(bestPv[2]);
              if(retreat.from===knight.square && retreat.piece==='n' && recovery.captured==='p' && recovery.color===evidence.mover && balance(initial,evidence.beneficiary)>0)
                idea.recovery={line:[best.san,retreat.san,recovery.san],square:recovery.to};
            }
            result.blockedKnightChallenge=idea;
          }
        }
      }
    }
    const reply=evidence.steps[1];
    if(first?.piece==='p' && first.captured==='p' && reply?.captured==='p' && reply.to===first.to && bestPv[0] && !evidence.mate && !evidence.missedMate) {
      // Missing a recapture can preserve an existing pawn deficit even when
      // the next capture/recapture is an even trade. It is not a new pawn win.
      const before=new Chess(evidence.beforeFen),best=before.move(bestPv[0]);
      const target=initial.get(best.to),afterTrade=new Chess(reply.afterFen);
      const pawns=(board:Chess,color:Color)=>board.board().flat().filter(piece=>piece?.color===color && piece.type==='p').length;
      const pawnLead=pawns(initial,evidence.beneficiary)-pawns(initial,evidence.mover);
      if(best.captured==='p' && target?.type==='p' && target.color===evidence.beneficiary && first.from===best.to &&
        first.color===evidence.beneficiary && reply.color===evidence.mover && pawnLead>0 &&
        balance(before,evidence.beneficiary)===balance(initial,evidence.beneficiary)-1 &&
        balance(afterTrade,evidence.beneficiary)===balance(initial,evidence.beneficiary) &&
        pawns(afterTrade,evidence.beneficiary)-pawns(afterTrade,evidence.mover)===pawnLead)
        result.missedPawnRecovery={pawn:best.to,recovery:best.san,from:best.from,capture:first.san,reply:reply.san,square:first.to,check:first.check,pawnLead};
    }
    if(first && first.piece==='p' && !first.captured && !first.check && bestPv[0]) {
      const before=new Chess(evidence.beforeFen),best=before.move(bestPv[0]);
      const afterReply=new Chess(first.afterFen),target=afterReply.get(best.to);
      if(best.captured==='p' && target?.type==='p' && target.color===evidence.beneficiary &&
        initial.get(best.to)?.color===target.color && initial.get(best.to)?.type===target.type &&
        !initial.attackers(best.to,evidence.beneficiary).includes(first.from) && afterReply.attackers(best.to,evidence.beneficiary).includes(first.to)) {
        const recapture=afterReply.moves({verbose:true}).find(item=>item.to===best.to && item.from===best.from && item.captured==='p');
        if(recapture) {
          const punishment=new Chess(recapture.after).moves({square:first.to,verbose:true}).find(item=>item.to===best.to && !!item.captured && values[item.captured]>values.p);
          if(punishment)result.securedPawn={square:best.to,defender:first.to,recapture:recapture.san,reply:punishment.san,extraPawn:balance(initial,evidence.beneficiary)===1};
        }
      }
    }
  } catch {return {};}
  const centralTempo=inspectCentralTempo(evidence,bestPv);
  if(centralTempo)result.centralTempo=centralTempo;
  const kingDecoy=inspectKingDecoy(evidence,bestPv[0]);
  if(kingDecoy)result.kingDecoy=kingDecoy;
  return result;
}
