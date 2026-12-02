import {Chess,SQUARES,type Square} from 'chess.js';
import {replay} from './game';
import {colorName,other,pieceNames} from './tacticalEvidence';
import {defenseWithPiece,supportedSquare} from './positionIntent';
import {pawnDefenseOutcome} from './opponentOpportunity';
import {asksForHint} from './coachIntent';

const pawnQuestion=/^what (?:is|does) (?:the )?pawn on ([a-h][1-8]) (?:defending|defend|protecting|protect)\??$/;
const list=new Intl.ListFormat('en',{style:'long',type:'conjunction'});

function squareEvidence(moves:readonly string[],question:string,includeCaptures:boolean) {
  const squares=[...new Set(Array.from(question.matchAll(/\b[a-h][1-8]\b/gi),match=>match[0].toLowerCase() as Square))].slice(0,3);
  if(!squares.length)return [];
  const board=replay(moves),legal=includeCaptures ? board.moves({verbose:true}):[];
  return squares.map(square=>{
    const piece=board.get(square);
    const occupancy=piece ? `${colorName(piece.color)} has a ${pieceNames[piece.type]} on ${square}.`:`${square} is empty in this position.`;
    const relationships=(['w','b'] as const).map(color=>{
      const sources=board.attackers(square,color).map(from=>`the ${pieceNames[board.get(from)!.type]} on ${from}`);
      return sources.length ? `${colorName(color)} ${piece?.color===color?'defends':'attacks'} ${square} with ${list.format(sources)}.`:`No ${colorName(color)} piece ${piece?.color===color?'defends':'attacks'} ${square}.`;
    });
    const captures=legal.filter(move=>move.to===square && move.captured).slice(0,2);
    const exchanges=captures.map(move=>{
      const recaptures=new Chess(move.after).moves({verbose:true}).filter(reply=>reply.to===square && reply.captured);
      const reply=recaptures.length ? ` The opponent can recapture with ${list.format(recaptures.map(item=>item.san))}.`:'';
      return `${colorName(move.color)} can play ${move.san}, taking the ${pieceNames[move.captured!]}.${reply}`;
    });
    return {occupancy,relationships,exchanges,owner:piece?.color};
  });
}

export function checkedSquareFacts(moves:readonly string[],question:string,includeCaptures=true):string[] {
  return squareEvidence(moves,question,includeCaptures).flatMap(({occupancy,relationships,exchanges})=>[occupancy,...relationships,...exchanges]);
}

export function squareQuestionReply(moves:readonly string[],question:string):string {
  const support=defensiveMoveReply(moves,question) ?? pieceSupportReply(moves,question);
  if(support)return support;
  const defense=/\b(?:defend\w*|protect\w*|guards?)\b/i.test(question);
  const control=/\b(?:attacks?|attacking|controls?)\b/i.test(question);
  return squareEvidence(moves,question,false).flatMap(({occupancy,relationships,owner})=>{
    if(defense && owner)return [relationships[owner==='w' ? 0:1]];
    if(control || defense)return relationships;
    return [occupancy];
  }).join(' ');
}

function defensiveMoveReply(moves:readonly string[],question:string):string|undefined {
  const request=defenseWithPiece(question);
  if(!request)return;
  const {square,piece}=request,board=replay(moves),pawn=board.get(square);
  if(pawn?.type!=='p')return `There’s no pawn on ${square} on this board.`;
  if(board.turn()!==pawn.color)return `It’s ${colorName(board.turn())}’s turn. First check what can take the pawn on ${square} and what could recapture.`;
  const name=pieceNames[piece];
  const existing=board.attackers(square,pawn.color).some(from=>board.get(from)?.type===piece);
  if(asksForHint(question))return `Check whether a ${name} can cover ${square}, then trace what happens if the opponent takes the pawn and you recapture.`;
  const answers=board.moves({verbose:true}).filter(move=>move.piece===piece).flatMap(move=>{
    board.move(move.lan);
    const covers=board.attackers(square,pawn.color).includes(move.to);
    const answer=covers ? pawnDefenseOutcome(board,square)?.text ?? `${move.san} puts a ${name} on ${move.to}, where it covers ${square}.`:undefined;
    board.undo();
    return answer ? [answer]:[];
  });
  if(answers.length)return answers.join(' ');
  return existing ? `A ${name} already covers ${square}.`:`No legal ${name} move covers ${square} from this position.`;
}

function pieceSupportReply(moves:readonly string[],question:string):string|undefined {
  const square=supportedSquare(question);
  if(!square)return;
  const board=replay(moves),piece=board.get(square);
  if(!piece)return `There’s no piece on ${square} in this position.`;
  const defenders=board.attackers(square,piece.color).map(from=>{
    const defender=board.get(from)!;
    return `the ${pieceNames[defender.type]} on ${from}`;
  });
  if(!defenders.length)return `${colorName(piece.color)}’s ${pieceNames[piece.type]} on ${square} has no direct defender.`;
  return `${colorName(piece.color)}’s ${pieceNames[piece.type]} on ${square} is supported by ${list.format(defenders)}.`;
}

function defenseAnswer(text:string):Square[] {
  const claim=/^(?:i think )?(?:(?:it(?:'s| is)|the pawn is) defending|(?:it|the pawn) (?:defends|protects|guards)) (.+)$/.exec(text)?.[1];
  if(!claim || /[?]|\b(?:not|but|except|instead|or)\b/.test(claim))return [];
  return [...new Set(Array.from(claim.matchAll(/\b[a-h][1-8]\b/g),match=>match[0] as Square))];
}

function pawnDefense(board:Chess,question:string,prompt?:string):string|undefined {
  const named=question.match(pawnQuestion)?.[1] as Square|undefined;
  const claimed=defenseAnswer(question);
  if(!named && !claimed.length)return;
  const prompted=prompt?.toLowerCase().match(pawnQuestion)?.[1] as Square|undefined;
  // A pawn is uniquely identifiable from two named diagonals even after the hint has changed.
  const candidates=claimed.length===2 && !named && !prompted ? board.board().flat().filter(piece=>
    piece?.type==='p' && claimed.every(square=>board.attackers(square,piece.color).includes(piece.square))) : [];
  const from=named ?? prompted ?? (candidates.length===1 ? candidates[0]?.square:undefined);
  if(!from)return 'Which pawn do you mean?';
  const pawn=board.get(from);
  if(pawn?.type!=='p')return named ? `There’s no pawn on ${from} in this position.`:undefined;
  const targets=SQUARES.filter(square=>board.attackers(square,pawn.color).includes(from));
  const defended=targets.flatMap(square=>{
    const piece=board.get(square);
    return piece?.color===pawn.color ? [`the ${pieceNames[piece.type]} on ${square}`]:[];
  });
  const subject=`The ${from}-pawn`;
  const lead=defended.length ? `${subject} defends ${list.format(defended)}.`:`${subject} controls ${list.format(targets)}. It has no friendly piece to defend there.`;
  const empty=claimed.filter(square=>targets.includes(square) && !board.get(square));
  const outside=claimed.filter(square=>!targets.includes(square));
  const correct=claimed.length>0 && claimed.every(square=>targets.includes(square) && board.get(square)?.color===pawn.color);
  const detail=empty.length===1 ? ` It also controls ${empty[0]}, which is empty on this board.`:
    empty.length>1 ? ` ${list.format(empty)} are both empty on this board.`:'';
  const correction=outside.length ? ` Its diagonals reach ${list.format(targets)}.`:'';
  return (correct ? 'Exactly. ': '')+lead+(defended.length ? detail:'')+correction;
}

function forkChallenge(board:Chess,text:string):string|undefined {
  const square=text.match(/\b([a-h][1-8]) (?:does not fork|doesn't fork|is not a fork|isn't a fork)\b/)?.[1] as Square|undefined;
  if(!square || /\b\d+\s*(?:\.|…)/.test(text))return;
  const piece=board.get(square);
  if(!piece)return `${square} is empty on this board. Which move or piece did you mean?`;
  const attacked=board.board().flat().flatMap(target=>target?.color===other(piece.color) && board.attackers(target.square,piece.color).includes(square)
    ? [`the ${pieceNames[target.type]} on ${target.square}`]:[]);
  const subject=`The ${pieceNames[piece.type]} on ${square}`;
  if(attacked.length>=2)return `${subject} attacks ${list.format(attacked)}. Those are the targets to check when judging a fork.`;
  if(attacked.length===1)return `You’re right. ${subject} only attacks ${attacked[0]}. A fork needs at least two targets.`;
  const diagonals=piece.type==='p' ? SQUARES.filter(target=>board.attackers(target,piece.color).includes(square)):[];
  return `You’re right. ${subject} attacks no opposing piece.${diagonals.length ? ` It controls ${list.format(diagonals)}.`:''} A fork needs at least two targets.`;
}

export function positionInquiry(moves:readonly string[],question:string,prompt?:string):string|undefined {
  const support=/\b\d+\s*(?:\.|…)/.test(question) ? undefined:defensiveMoveReply(moves,question) ?? pieceSupportReply(moves,question);
  if(support)return support;
  const text=question.trim().toLowerCase().replace(/[’]/g,"'").replace(/\*\*/g,'');
  if(!/\b(?:defend\w*|protect\w*|guards|fork)\b/.test(text))return;
  const board=replay(moves);
  return pawnDefense(board,text,prompt) ?? forkChallenge(board,text);
}
