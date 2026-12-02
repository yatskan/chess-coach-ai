import {Chess,type Color,type PieceSymbol,type Square} from 'chess.js';
import type {TacticEvidence} from './tacticalEvidence';
export interface CentralTempo {
  pawn:Square;knight:Square;retreat:Square;retreatIndex:number;
  alternative:{move:string;pawn:Square;target:Square;capture:string};
  recovery?:{start:number;end:number;queen:Square;equalMaterial:boolean};
}
const values:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
function material(board:Chess,color:Color){return board.board().flat().reduce((sum,piece)=>sum+(piece?values[piece.type]*(piece.color===color?1:-1):0),0);}
// A knight recapture can concede a pawn advance with tempo, whereas the
// alternative pawn recapture creates a concrete counter-threat of its own.
export function inspectCentralTempo(evidence:TacticEvidence,bestPv:readonly string[]):CentralTempo|undefined {
  try {
    const first=evidence.steps[0],initial=new Chess(evidence.afterFen),before=new Chess(evidence.beforeFen);
    if(!first || first.piece!=='p' || first.captured || first.check || !/^[de][45]$/.test(first.to) || first.to[1]!==(evidence.beneficiary==='w'?'5':'4') || initial.get(evidence.to)?.type!=='n' || before.get(evidence.to)?.type!=='p' || !bestPv[0] || evidence.mate || evidence.missedMate)return;
    const alternative=new Chess(evidence.beforeFen),best=alternative.move(bestPv[0]);
    if(best.piece!=='p' || best.captured!=='p' || best.to!==evidence.to)return;
    const developed=initial.board().flat().find(piece=>piece?.color===evidence.mover && piece.type==='n' && piece.square!==evidence.to && piece.square[1]!== (evidence.mover==='w'?'1':'8') &&
      !initial.attackers(piece.square,evidence.beneficiary).includes(first.from) && new Chess(first.afterFen).attackers(piece.square,evidence.beneficiary).includes(first.to));
    if(!developed)return;
    const retreatIndex=evidence.steps.findIndex((step,index)=>index>0 && index<6 && step.color===evidence.mover && step.piece==='n' && step.from===developed.square && step.to[1]===(evidence.mover==='w'?'1':'8') && !step.captured && !step.check);
    if(retreatIndex<0)return;
    const retreat=evidence.steps[retreatIndex],afterRetreat=new Chess(retreat.afterFen);
    if(afterRetreat.get(first.to)?.type!=='p' || !afterRetreat.attackers(developed.square,evidence.beneficiary).includes(first.to))return;
    alternative.move(first.lan);
    const counter=alternative.moves({square:best.to,verbose:true}).find(move=>move.captured==='n' && initial.get(move.to)?.color===evidence.beneficiary && !initial.attackers(move.to,evidence.mover).includes(evidence.to));
    if(!counter)return;
    const result:CentralTempo={pawn:first.to,knight:developed.square,retreat:retreat.to,retreatIndex,
      alternative:{move:best.san,pawn:best.to,target:counter.to,capture:counter.san}};
    for(let index=retreatIndex+1;index+2<evidence.steps.length && index<8;index++) {
      const [take,reply,recover]=evidence.steps.slice(index,index+3);
      if(take.color===evidence.beneficiary && take.piece==='n' && take.captured==='n' && take.to===evidence.to && reply.color===evidence.mover && reply.piece==='p' && reply.captured==='n' && reply.to===take.to && recover.color===evidence.beneficiary && recover.piece==='q' && recover.captured==='p' && recover.to===take.to && material(new Chess(recover.afterFen),evidence.beneficiary)===material(before,evidence.beneficiary)) {
        result.recovery={start:index,end:index+2,queen:recover.to,equalMaterial:material(before,evidence.beneficiary)===0};break;
      }
    }
    return result;
  } catch {/* Incomplete or illegal comparisons supply no causal claim. */}
}
