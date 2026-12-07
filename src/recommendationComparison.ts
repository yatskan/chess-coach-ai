import {Chess} from 'chess.js';
import type {MoveAssessment} from './analysis';
import {moveLabel,type comparedCoachRecommendation} from './coachTarget';
import {replay} from './game';
import {inspectTactic,pieceNames} from './tacticalEvidence';

export function compareRecommendedMove(moves:readonly string[],assessment:MoveAssessment,
 comparison:NonNullable<ReturnType<typeof comparedCoachRecommendation>>):string|undefined {
  const {earlier,current}=comparison;
  if(earlier.ply<1 || current.ply!==moves.length || current.ply<=earlier.ply)return;

  const previous=replay(moves.slice(0,earlier.ply-1));
  const offer=previous.moves({verbose:true}).find(move=>move.san===earlier.san || move.san.replace(/[+#]$/,'')===earlier.san);
  if(!offer || offer.lan!==assessment.move)return;
  previous.move(offer.lan);
  const facts=inspectTactic(assessment);
  const capture=facts?.consequences?.capture;
  const reply=facts?.steps[0];
  if(!facts || !reply?.captured || capture?.index!==0)return;

  const previousCapture=previous.moves({verbose:true}).find(move=>move.lan===reply.lan && move.captured===reply.captured);
  if(!previousCapture)return;
  previous.move(previousCapture.lan);
  const recaptures=previous.moves({verbose:true}).filter(move=>move.to===reply.to && move.captured===reply.piece);
  const now=new Chess(reply.afterFen);
  const pin=facts.pins.find(item=>{
    if(!recaptures.some(move=>move.from===item.square && move.piece===item.piece) ||
      !now.attackers(reply.to,facts.mover).includes(item.square))return false;
    const hypothetical=new Chess(reply.afterFen);
    hypothetical.remove(item.square);
    hypothetical.put({type:item.piece,color:facts.mover},reply.to);
    return hypothetical.attackers(item.king,facts.beneficiary).includes(item.attacker);
  });
  if(!pin)return;

  const intervening=replay(moves).history({verbose:true}).slice(earlier.ply-1).reverse();
  const distance=intervening.findIndex(move=>move.color===facts.beneficiary && move.to===pin.attacker && move.piece===pin.attackerPiece);
  const change=distance>=0 ? `After ${moveLabel(moves.slice(0,moves.length-distance))}` : `By ${current.text}`;
  const defender=`the ${pieceNames[pin.piece]} on ${pin.square}`;
  return `With ${earlier.text}, ${defender} could recapture on ${reply.to}. ${change}, the ${pieceNames[pin.attackerPiece]} on ${pin.attacker} pins ${defender} to the king on ${pin.king}. That’s why ${reply.label} wins the ${pieceNames[reply.captured]}.`;
}
