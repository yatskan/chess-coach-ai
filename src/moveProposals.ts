import {refersToPlayedLine} from './playedLineIntent';
import {asksForBetterAlternative} from './coachIntent';
import {comparedCoachRecommendation} from './coachTarget';
import type {PieceSymbol,Square} from 'chess.js';
import {replay} from './game';
import {analysisKey,annotateMove,formatScore,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {candidateIdea,type PositionChoice} from './positionCoach';
import {inspectTactic,tacticLead} from './tacticalEvidence';
import {captureQueenTrade,checkedKingAttack} from './positionPlan';

export interface ProposedMove {text:string;san?:string;uci?:string;reason?:string}
export interface ProposalDiscussion {root:string[];entries:ProposedMove[];suggested:ProposedMove[];clarification?:string}
const plain=(text:string)=>text.replace(/[+#?!]/g,'');
const names:Record<PieceSymbol,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const tokens=/(?<![\w])(?:[KQRBN]?[a-h][1-8]\s*(?:x|-|to)?\s*[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?[+#]?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)(?![\w])/g;
function captureTargetMentions(text:string):{target:Square;phrase:string}[] {
  const captures=/\b(?:take|taking|capture|capturing)\s+(?:(?:(?:the|a|that|this|free|loose|undefended|unprotected|hanging|their|your|my|(?:white|black)['’]s|pawn|knight|bishop|rook|queen|piece)\s+){0,5}on\s+)?([a-h][1-8])\b/gi;
  return [...text.matchAll(captures)].map(match=>({target:match[1].toLowerCase() as Square,phrase:match[0]}));
}
export function parseProposals(question:string,moves:readonly string[],focusQuestion=''):ProposalDiscussion|null {
  if(asksForBetterAlternative(question) || refersToPlayedLine(question) || comparedCoachRecommendation(question))return null;
  const text=question.replace(/[*`_]/g,''),targets=captureTargetMentions(text);
  const notation=targets.reduce((remaining,{phrase})=>remaining.replace(phrase,' '),text);
  const mentioned=[...notation.matchAll(tokens)].map(match=>match[0].replace(/\s+/g,'')).filter(token=>!targets.length || !/^[a-h][1-8]$/.test(token));
  if(!mentioned.length && !targets.length)return null;
  const future=/\b(?:thinking|consider(?:ing)?|either|maybe|perhaps|what (?:about|if)|would|could|should|can I|try|propos\w*)\b/i.test(text);
  if(!future && /\b(?:was|were|played|you said|last move)\b|\b\d+\.{1,3}/i.test(text))return null;
  const bare=text.replace(tokens,'').replace(/\b(?:and|or|why|not)\b/gi,'').replace(/[\s,?!.;]+/g,'')==='';
  if(!future && !bare && !targets.length)return null;
  const board=replay(moves),legal=board.moves({verbose:true});
  const spoken=targets.flatMap(({target}):ProposedMove[]=>{
    const captures=legal.filter(move=>move.to===target && move.captured);
    return captures.length ? captures.map(move=>({text:move.san,san:move.san,uci:move.lan})) :
      [{text:`Capture on ${target}`,reason:`There is no legal capture on ${target} in this position.`}];
  });
  const explicit=[...new Set(mentioned)].slice(0,4).map(token=>{
    const coordinate=/^([KQRBN]?)([a-h][1-8])(?:x|-|to)?([a-h][1-8])(?:=([QRBN]))?$/.exec(token);
    const match=coordinate ? legal.find(move=>move.from===coordinate[2] && move.to===coordinate[3] && (!coordinate[1] || move.piece===coordinate[1].toLowerCase()) && (!/x/.test(token) || !!move.captured) && (!coordinate[4] || move.promotion===coordinate[4].toLowerCase())):legal.find(move=>plain(move.san)===plain(token));
    if(match)return {text:token,san:match.san,uci:match.lan};
    const to=(coordinate?.[3] ?? /([a-h][1-8])(?:=[QRBN])?[+#]?$/.exec(token)?.[1]) as Square|undefined;
    const from=coordinate?.[2] as Square|undefined,piece=from ? board.get(from):undefined,target=to ? board.get(to):undefined;
    const reason=from && !piece ? `There is no piece on ${from}.`:piece?.color!==undefined && piece.color!==board.turn() ? `The piece on ${from} is not the side to move.`:piece?.type==='p' && /x/.test(token) && from?.[0]===to?.[0] ? `A pawn on ${from} captures diagonally; it cannot capture straight ahead on ${to}.`:/x/.test(token) && !target && !legal.some(move=>move.to===to && move.isEnPassant()) ? `There is no opposing piece on ${to} to capture.`:target?.color===board.turn() ? `${to} is occupied by your own ${names[target.type]}.`:`${token} is not legal in this position. Check the starting and landing squares${board.isCheck() ? ' and whether it answers the check':''}.`;
    return {text:token,reason};
  });
  const entries=[...new Map([...spoken,...explicit].map(entry=>[entry.uci ?? entry.text,entry])).values()].slice(0,4);
  const focus=/\b(?:pawn|piece|knight|bishop) on ([a-h][1-8])/.exec(focusQuestion)?.[1];
  const wanted=entries.filter(item=>!item.uci).map(item=>/^[KQRBN]/.test(item.text) ? item.text[0].toLowerCase():'p');
  const suggested=focus ? legal.filter(move=>move.captured && move.to===focus && wanted.includes(move.piece)).map(move=>({text:move.san,san:move.san,uci:move.lan})):[];
  return {root:[...moves],entries,suggested,clarification:suggested.length ? `Were you thinking of captures on ${focus}? ${suggested.map(move=>move.san).join(' or ')} ${suggested.length===1 ? 'is':'are'} legal here.`:undefined};
}

export function proposalPaths(discussion:ProposalDiscussion):string[][] {
  return discussion.entries.filter(move=>move.san && move.uci).map(move=>[...discussion.root,move.san!]);
}
export function proposalVerdict(root:readonly string[],entry:ProposedMove,assessment:MoveAssessment|undefined,human?:'w'|'b'):string {
  if(entry.reason)return `${entry.text}: ${entry.reason}`;
  const path=[...root,entry.san!];
  if(!qualifiedAssessment(path,assessment) || assessment!.best.depth<20)return `Checking ${entry.san} against the alternatives in this position…`;
  const grade=annotateMove(assessment),facts=inspectTactic(assessment),purpose=candidateIdea(root,entry.uci!);
  const board=replay(root),trade=captureQueenTrade(board,entry.uci!);
  if(trade && assessment!.played.pv[1]===trade.reply.lan && assessment!.played.pv[2]===trade.recapture.lan) {
    const serious=grade && ['mistake','blunder','miss'].includes(grade.kind);
    const attack=serious ? checkedKingAttack(root,assessment!.best):undefined;
    const score=assessment!.played.score;
    const edge=serious && score.kind==='cp' && score.value*(trade.move.color==='w'?1:-1)>50 ? `${trade.move.color==='w'?'White':'Black'} still has the better position after the capture.`:'';
    const takeaway=serious ? attack ? `The bigger opportunity is the attack on the king. ${attack}` : 'The engine found a stronger continuation before allowing the queen trade.' : '';
    return [`Yes, ${entry.san} is legal and takes the ${names[trade.move.captured!]} on ${trade.move.to}. The pin is to the queen.`,
      `${trade.reply.san} can be answered by ${trade.recapture.san}. In that exchange the queens come off and you gain the ${names[trade.move.captured!]}.`,edge,takeaway].filter(Boolean).join(' ');
  }
  if(grade && ['mistake','blunder','miss'].includes(grade.kind)) {
    const cause=facts && tacticLead(facts,human);if(cause)return `${entry.san} is a ${grade.label.toLowerCase()} here. ${cause}`;
    try {const next=assessment!.played.pv[1],reply=next && candidateIdea(path,next);if(reply)return `${entry.san} is a ${grade.label.toLowerCase()} in this comparison. The reply to investigate is concrete: ${reply}`;}catch{/* An invalid tail cannot supply teaching. */}
    return `The comparison for ${entry.san} is complete. Open its checked continuation to investigate the problem.`;
  }
  if(grade?.kind==='inaccuracy')return `${entry.san} is playable, but less precise than the stronger alternatives. ${purpose ?? ''}`;
  return `${entry.san} ${grade?.kind==='best' ? 'is the engine’s first choice':'is a sound option'} here. ${purpose ?? ''}`;
}
export function proposedChoices(discussion:ProposalDiscussion,assessments:ReadonlyMap<string,MoveAssessment>,useSuggestions=false):PositionChoice[] {
  const board=replay(discussion.root),entries=useSuggestions ? [...discussion.entries.filter(entry=>entry.uci),...discussion.suggested]:discussion.entries;
  return [...new Map(entries.filter(entry=>entry.uci && entry.san).map(entry=>[entry.uci,entry])).values()].map(entry=>{
    const assessment=assessments.get(analysisKey([...discussion.root,entry.san!]));
    return {key:analysisKey(discussion.root),fen:board.fen(),move:entry.uci!,san:entry.san!,score:qualifiedAssessment([...discussion.root,entry.san!],assessment) ? formatScore(assessment!.played.score):'',idea:candidateIdea(discussion.root,entry.uci!)};
  });
}
