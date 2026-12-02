import {centralAdvancePreparation,coordinatedPlan,kingPawnAdvance} from './positionPlan';
import {Chess,type Color,type PieceSymbol,type Square} from 'chess.js';
import {replay} from './game';
import {analysisKey,type Observation} from './analysis';
import {queenPins} from './exchangeLesson';

const names:Record<PieceSymbol,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const side=(color:Color)=>color==='w' ? 'White':'Black';
const other=(color:Color):Color=>color==='w' ? 'b':'w';
const values:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
interface Workload {square:Square;target:Square;pawn:Square;color:Color;piece:PieceSymbol}
export interface PositionHint {notes:string[];prompts:string[];includesMaterial?:boolean}

function workload(board:Chess):Workload|undefined {
  const last=board.history({verbose:true}).at(-1);
  if(!last || last.color===board.turn() || last.piece==='p' || last.piece==='k')return;
  for(const square of board.attackers(last.to,last.color)) {
    if(board.get(square)?.type!=='p')continue;
    const pawn=board.board().flat().find(item=>item?.color===last.color && item.type==='p' && item.square!==square && board.attackers(item.square,last.color).includes(square));
    if(pawn)return {square,target:last.to,pawn:pawn.square,color:last.color,piece:last.piece};
  }
}
function exchangeProof(moves:readonly string[],fact:Workload,observation?:Observation) {
  const before=replay(moves),line=observation?.lines[0];
  if(observation?.key!==analysisKey(moves) || observation.fen!==before.fen() || observation.depth<16 || line?.depth!==observation.depth || !line.move || line.pv[0]!==line.move)return;
  try {
    const board=replay(moves),sequence=line.pv.map(uci=>board.move(uci)),[capture,reply,lever]=sequence;
    if(capture?.to!==fact.target || capture.captured!==fact.piece || reply?.from!==fact.square || reply.piece!=='p' || reply.to!==capture.to || reply.captured!==capture.piece || values[capture.piece]!==values[capture.captured])return;
    const changed=new Chess(reply.after);
    if(changed.attackers(fact.pawn,fact.color).includes(reply.to))return;
    const doubled=changed.board().flat().some(item=>item?.color===fact.color && item.type==='p' && item.square!==reply.to && item.square[0]===reply.to[0]);
    const pawnLever=lever?.color===before.turn() && lever.piece==='p' && !lever.captured && new Chess(lever.after).attackers(reply.to,lever.color).includes(lever.to);
    return {file:reply.to[0],newPawn:reply.to,doubled,pawnLever};
  }catch{return;}
}
export function structuralClue(moves:readonly string[],uci:string,observation?:Observation) {
  const fact=workload(replay(moves));if(!fact || observation?.lines[0]?.move!==uci)return;
  const proof=exchangeProof(moves,fact,observation);return proof ? {...fact,...proof}:undefined;
}
export function structuralCandidate(moves:readonly string[],uci:string,observation?:Observation):string|undefined {
  const clue=structuralClue(moves,uci,observation);if(!clue)return;
  const move=replay(moves).move(uci);
  return `${move.san} offers an equal-value piece exchange. If the pawn on ${clue.square} recaptures on ${clue.target}, ${side(clue.color)}${clue.doubled ? ` gets doubled pawns on the ${clue.file}-file and`:''} loses that pawn’s support of ${clue.pawn}.`;
}
export function positionHint(moves:readonly string[],step=0,observation?:Observation,question=''):PositionHint {
  const board=replay(moves),color=board.turn(),opponent=other(color),fact=workload(board);
  if(board.isCheck()) {
    const king=board.board().flat().find(item=>item?.color===color && item.type==='k');
    return {notes:[`${side(color)}’s king${king ? ` on ${king.square}`:''} is in check. First look for a way to meet that threat while improving the position of a piece.`],prompts:['Which moves could answer the check and gain something else?']};
  }
  if(fact) {
    const proof=exchangeProof(moves,fact,observation);
    const initial=`${side(opponent)}’s ${names[fact.piece]} on ${fact.target} is supported by the pawn on ${fact.square}, which also supports the pawn on ${fact.pawn}. Look at how changing that pawn’s job could loosen the center.`;
    const next=proof ? `Visualize a central exchange that draws the ${fact.square} pawn away.${proof.doubled ? ` It would leave two ${side(opponent)} pawns on the ${proof.file}-file.`:''} Which support would the pawn on ${fact.pawn} lose?`:`What would happen to the pawn on ${fact.pawn} if its ${fact.square} defender had to recapture elsewhere?`;
    const stronger=proof?.pawnLever ? `After that structural change, look for a pawn advance that attacks the new pawn on ${proof.newPawn}. Your aim is to make ${side(opponent)} defend the loosened center.`:next;
    return {notes:[step>=2 ? stronger:step===1 ? next:initial],prompts:[`What is the pawn on ${fact.square} defending?`,'How could a central exchange change the pawn structure?']};
  }
  const coordination=coordinatedPlan(moves,observation);
  if(coordination) {
    const fact=coordination;
    const levels=[`${side(color)}’s ${names[fact.blockerPiece]} on ${fact.blockerSquare} blocks the ${names[fact.piece]} on ${fact.square} from attacking ${side(opponent)}’s ${names[fact.targetPiece]} on ${fact.target}. Look for a safe reroute that opens this line.`,
      `Trace the line from ${fact.square} to ${fact.target}. Moving the ${names[fact.blockerPiece]} off ${fact.blockerSquare} would bring the ${names[fact.piece]} into the attack. Which safe squares could the blocking piece use?`,
      `The aim is to activate the ${names[fact.piece]} against ${fact.target} while improving the ${names[fact.blockerPiece]}. Compare its safe reroutes and check the opponent’s most active reply.`];
    return {notes:[levels[Math.min(step,2)]],prompts:[`How could you reroute the ${names[fact.blockerPiece]} to activate the ${names[fact.piece]}?`]};
  }
  const advanced=board.board().flat().filter(item=>item?.color===opponent && item.type==='p' && /^[de][45]$/.test(item.square)).sort((a,b)=>opponent==='b' ? Number(a!.square[1])-Number(b!.square[1]):Number(b!.square[1])-Number(a!.square[1]))[0];
  const pin=queenPins(board,color)[0];
  if(pin && !/\b(?:challenge|undermine)\b.*\bpawn\b/i.test(question))return {notes:[step===0 ? `The ${names[pin.piece]} on ${pin.square} is tied to the queen on ${pin.queen} by the ${names[pin.attackerPiece]} on ${pin.attacker}. Look for ways to change that relationship before choosing your continuation.`:`Consider whether the piece on ${pin.attacker} can be challenged, or whether another piece could shield the queen on ${pin.queen}.`],prompts:[`How can ${side(color)} deal with the pin on ${pin.square}?`,...(advanced ? [`How can ${side(color)} challenge the pawn on ${advanced.square}?`]:[])]};
  if(advanced) {
    const defender=board.attackers(advanced.square,opponent).find(square=>board.get(square)?.type==='p');
    const supporters=board.attackers(advanced.square,opponent).map(square=>`${names[board.get(square)!.type]} on ${square}`);
    const captures=board.moves({verbose:true}).filter(move=>move.to===advanced.square && move.captured);
    const kinds=[...new Set(captures.map(move=>names[move.piece]))];
    const levels=[defender ? `${side(opponent)}’s pawn on ${advanced.square} is supported by the pawn on ${defender}. Look at ways to undermine that central foothold.`:`The pawn on ${advanced.square} is an important part of ${side(opponent)}’s center. Look at its support and how your pieces or pawns could put it under pressure.`,
      supporters.length ? `The pawn on ${advanced.square} is supported by the ${supporters.join(' and ')}. Trace the recaptures: which of your pieces or pawns could still take part after the first exchange?`:`The pawn on ${advanced.square} has no direct defender. Before capturing, check which lines the exchange would open and whether your king would be safe.`,
      kinds.length>1 ? `A ${kinds.join(' and a ')} can both capture on ${advanced.square}. Compare the resulting positions: which piece or pawn would remain available for the next recapture?`:kinds.length ? `One of your ${kinds[0]}s can capture on ${advanced.square}. Trace the opponent’s reply and your next response before deciding.`:`Look for a pawn advance that attacks ${advanced.square}. Consider whether it would loosen any squares around your own king.`];
    return {notes:[levels[Math.min(2,step)]],prompts:[`How can ${side(color)} challenge the pawn on ${advanced.square}?`]};
  }
  const ownCenter=board.board().flat().find(item=>item?.color===color && item.type==='p' && /^[de][45]$/.test(item.square));
  const home=color==='w' ? '1':'8',pawnRank=color==='w' ? '2':'7';
  const bishops=(['c','f'] as const).map(file=>`${file}${home}` as Square).filter(square=>board.get(square)?.color===color && board.get(square)?.type==='b');
  const blocked=([['c','d'],['f','e']] as const).map(([bishop,pawn])=>({bishop:`${bishop}${home}` as Square,pawn:`${pawn}${pawnRank}` as Square})).find(item=>bishops.includes(item.bishop) && board.get(item.pawn)?.color===color && board.get(item.pawn)?.type==='p');
  const pressure=kingPawnAdvance(board);
  if(pressure && blocked) {
    const center=centralAdvancePreparation(board,blocked.pawn);
    if(center) {
      const plan=`Prepare the central advance to free the bishop on ${blocked.bishop}. If the pawn goes straight to ${center.square}, the knight on ${center.knight} can take it and attack the queen on ${center.queen}.`;
      return {notes:[pressure,plan,...(step?[`The pawn on ${blocked.pawn} also blocks the bishop on ${blocked.bishop}. Look for support so advancing it can free that bishop.`]:[])],
        prompts:[`Which pawn could support ${center.square}?`]};
    }
    return {notes:[pressure,step ? `The pawn on ${blocked.pawn} blocks a diagonal for the bishop on ${blocked.bishop}.`:`Look for a way to develop the bishop on ${blocked.bishop} while preparing for that push.`],
      prompts:['How would a pawn exchange change the cover in front of the king?']};
  }
  if(pressure)return {notes:[pressure],prompts:['How would a pawn exchange change the cover in front of the king?']};
  const count=(owner:Color,type:PieceSymbol)=>board.board().flat().filter(piece=>piece?.color===owner && piece.type===type).length;
  const pawnLead=count(color,'p')-count(opponent,'p'),equalPieces=(['q','r','b','n'] as const).every(type=>count(color,type)===count(opponent,type));
  if(pawnLead>0 && equalPieces && bishops.length && blocked) {
    const material=`You have ${pawnLead===1 ? 'an extra pawn':`${pawnLead===2 ? 'two':pawnLead} extra pawns`}`;
    const notes=[`${material}. Your ${bishops.length>1 ? 'bishops are':'bishop is'} still on ${bishops.join(' and ')}. Look for a pawn move that gives the bishop on ${blocked.bishop} a useful diagonal.`,
      `The pawn on ${blocked.pawn} blocks a diagonal for your bishop on ${blocked.bishop}. Look for a central pawn move that opens that bishop’s route into the game.`,
      `Focus on the pawn on ${blocked.pawn}: which legal advance could claim central space and free the bishop on ${blocked.bishop}? Then consider what reply you would need to meet.`];
    return {notes:[notes[Math.min(2,step)]],includesMaterial:step===0,prompts:['How could you open that diagonal while improving your center?']};
  }
  if(ownCenter)return {notes:[step===0 ? `${side(color)}’s pawn on ${ownCenter.square} gives you a foothold in the center. Examine which of your undeveloped pieces could work with it while keeping the king secure.`:blocked ? step===1 ? `Your pawn on ${blocked.pawn} blocks the bishop on ${blocked.bishop}. Consider how opening that diagonal could support your central plan.`:`Compare the legal advances of the ${blocked.pawn} pawn: which gives your pieces more useful central squares while keeping your king secure?`:`Trace the lines and jumps to ${ownCenter.square}. Remember to check the diagonals of nearby pawns.`],prompts:[`What already supports the pawn on ${ownCenter.square}?`]};
  const king=board.board().flat().find(item=>item?.color===opponent && item.type==='k');
  return {notes:[step===0 ? `Look at the open lines and the safety of ${side(opponent)}’s king${king ? ` on ${king.square}`:''}. Try to connect a developing move with a concrete threat.`:blocked ? step===1 ? `The pawn on ${blocked.pawn} limits your bishop on ${blocked.bishop}. Look at how a central pawn move could give that bishop a useful diagonal.`:`Compare the legal moves of the pawn on ${blocked.pawn}. Which could open the bishop’s diagonal and help you develop safely?`:`Compare the checks and captures your pieces can legally make. Which would improve your activity rather than simply trade an active piece?`],prompts:['Which piece could become active with a threat?']};
}

export function positionGuidance(moves:readonly string[],step=0,observation?:Observation,question='') {
  const levels=[0,1,2].map(index=>positionHint(moves,index,observation,question)).filter((hint,index,all)=>all.findIndex(item=>item.notes.join(' ')===hint.notes.join(' '))===index);
  const index=Math.min(step,levels.length-1);
  return {...levels[index],hintAvailable:index<levels.length-1};
}

export function structuralProgress(root:readonly string[],path:readonly string[],observation?:Observation):{text:string;question:string;lever:boolean}|undefined {
  if(path.length<root.length+2 || path.length>root.length+3 || !root.every((san,index)=>path[index]===san))return;
  const fact=workload(replay(root));if(!fact || !exchangeProof(root,fact,observation))return;
  try {
    const board=replay(root),[first,second,third]=path.slice(root.length).map(san=>board.move(san));
    if(first.lan!==observation!.lines[0].move || second.from!==fact.square || second.piece!=='p' || second.to!==fact.target || second.captured!==first.piece)return;
    const changed=new Chess(second.after),doubled=changed.board().flat().some(item=>item?.color===fact.color && item.type==='p' && item.square!==second.to && item.square[0]===second.to[0]);
    const lever=!!third && third.piece==='p' && third.color===first.color && !third.captured && new Chess(third.after).attackers(second.to,third.color).includes(third.to);
    if(third && !lever)return;
    const structure=`The pawn from ${fact.square} has recaptured on ${second.to}${doubled ? `, leaving ${side(fact.color)} with doubled pawns on the ${second.to[0]}-file`:''}. It no longer supports the pawn on ${fact.pawn}.`;
    return {text:lever ? `${third.san} puts that new pawn on ${second.to} under pressure with a pawn of your own. You are testing the center that the exchange loosened.`:structure,
      question:lever ? `Which of ${side(fact.color)}’s defences would you need to prepare for?`:`Which pawn could you advance to attack the new pawn on ${second.to}?`,lever};
  }catch{return;}
}
