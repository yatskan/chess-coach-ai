import {asksAboutCurrentPosition,asksAboutSquare,refersToPreviousAnswer} from './positionIntent';
import type { Color } from 'chess.js';
import { replay } from './game';
import {asksForBetterAlternative,asksForReason,challengesAssessment,wantsReplyContinuation} from './coachIntent';

export interface CoachTarget { moves: string[]; label: string; error?: string }
export function moveLabel(moves: readonly string[]): string {
  if (!moves.length) return 'Starting position';
  const ply = moves.length;
  return `${Math.ceil(ply/2)}${ply%2 ? '.' : '...'}${moves.at(-1)}`;
}
const plainSan = (san: string) => san.replace(/[+#!?]/g,'');

function numberedReferences(question:string) {
  const clean=question.replace(/[*`_]/g,'').replace(
    /\b(white|black)(?:[’']s)? (?:last )?move\s+(\d+)\s+(?=[KQRBN]?[a-h]|O-O)/gi,
    (_,side:string,number:string)=>`${side}’s move ${number}${side.toLowerCase()==='white' ? '.':'...'}`);
  const pattern=/\b(\d+)\s*(\.{1,3}|…)\s*([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?)(?!\w)/g;
  return {clean,matches:[...clean.matchAll(pattern)]};
}

function numberedReference(match:RegExpMatchArray|undefined) {
  if(!match)return;
  const ply=(Number(match[1])-1)*2+(match[2].length>1 || match[2]==='…' ? 2:1);
  return {text:match[0],ply,san:match[3]};
}

export function numberedCoachMove(question:string) {
  return numberedReference(numberedReferences(question).matches[0]);
}

export function comparedCoachRecommendation(question:string) {
  if(!asksForReason(question))return;
  const {clean,matches}=numberedReferences(question);
  if(matches.length!==2)return;
  const [first,second]=matches;
  const firstMove=numberedReference(first)!,secondMove=numberedReference(second)!;
  const prefix=clean.slice(0,first.index);
  const between=clean.slice(first.index!+first[0].length,second.index);
  const advice=/\b(?:you (?:said|suggested|recommended|told me)|your (?:suggestion|recommendation))\b/i;
  if(firstMove.ply<secondMove.ply && advice.test(prefix) && /\b(?:now|later|but|this time|when I played)\b/i.test(between))
    return {earlier:firstMove,current:secondMove};
  if(secondMove.ply<firstMove.ply && asksForReason(prefix) && advice.test(between))return {earlier:secondMove,current:firstMove};
}

export function resolveCoachTarget(question: string, moves: readonly string[], human: Color|undefined, viewedPly = moves.length, previous?: readonly string[],referencePaths:readonly (readonly string[])[]=[]): CoachTarget {
  const clean = question.replace(/[*`_]/g,'');
  const history = replay(moves).history({verbose:true});
  const target = (ply:number):CoachTarget => {const path=moves.slice(0,ply); return {moves:path,label:moveLabel(path)};};
  const referenced=():CoachTarget|undefined=>{
    const found=referencePaths.map(path=>resolveCoachTarget(question,path,human,path.length)).filter(result=>!result.error);
    const unique=new Map(found.map(result=>[result.moves.join(' '),result]));
    return unique.size===1 ? unique.values().next().value:undefined;
  };
  const numbered=comparedCoachRecommendation(clean)?.current ?? numberedCoachMove(clean);
  if (numbered) {
    const {ply,san,text}=numbered;
    if (ply>0 && history[ply-1] && plainSan(history[ply-1].san)===plainSan(san)) return target(ply);
    return referenced() ?? {moves:[],label:'Move not found',error:`I can’t find ${text} in this line. Could you check the move number and whether it was White’s or Black’s move?`};
  }
  if(asksAboutSquare(clean))return target(viewedPly);
  const mentioned = /(?<![\w])(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|O-O(?:-O)?)(?![\w])/.exec(clean)?.[0];
  if (mentioned) {
    let candidates = history.map((move,index)=>({move,ply:index+1})).filter(item=>plainSan(item.move.san)===plainSan(mentioned));
    if (human && /\b(my|your comment|you said)\b/i.test(clean)) candidates = candidates.filter(item=>item.move.color===human);
    if (candidates.length===1) return target(candidates[0].ply);
    if(!candidates.length) {const result=referenced();if(result)return result;}
    return {moves:[],label:'Choose a move',error:candidates.length ? `There’s more than one ${mentioned} in this line. Which move number do you mean?` : `I can’t find ${mentioned} in this line. Which move number did you mean?`};
  }
  if (human && /\b(my (?:last )?move|my mistake|my blunder)\b/i.test(clean)) {
    const item=history.slice(0,viewedPly).map((move,index)=>({move,ply:index+1})).reverse().find(item=>item.move.color===human);
    if (item) return target(item.ply);
  }
  const betterAlternative=asksForBetterAlternative(question);
  const namedSide=/\b(white|black)(?:[’']s)? (?:last )?move\b/i.exec(clean) ??
    (betterAlternative ? /\b(?:for|could|should) (white|black)\b/i.exec(clean):null);
  if((challengesAssessment(question) || betterAlternative && !namedSide) && previous && [moves,...referencePaths].some(path=>previous.length<=path.length && previous.every((san,index)=>path[index]===san)))return {moves:[...previous],label:moveLabel(previous)};
  if(namedSide) {
    const color=namedSide[1].toLowerCase()==='white' ? 'w':'b';
    const item=history.slice(0,viewedPly).map((move,index)=>({move,ply:index+1})).reverse().find(item=>item.move.color===color);
    if(item)return target(item.ply);
  }
  if(/\blast move\b/i.test(clean) && !/\b(my|opponent|computer|their)\b/i.test(clean))return target(viewedPly);
  if (asksAboutCurrentPosition(clean) || /\b(position|here|evaluation|eval|score|opening|theory|book|similar|related|another game)\b/i.test(clean)) return target(viewedPly);
  if (human && /\b(opponent|computer|their move)\b/i.test(clean)) {
    const item = history.slice(0,viewedPly).map((move,index)=>({move,ply:index+1})).reverse().find(item=>item.move.color!==human);
    if (item) return target(item.ply);
  }
  if (viewedPly<moves.length) return target(viewedPly);
  if (previous && (refersToPreviousAnswer(clean) || wantsReplyContinuation(clean)) && previous.length<=moves.length && previous.every((san,index)=>moves[index]===san)) return target(previous.length);
  if (human && (betterAlternative || /\b(why|hint|mistake|blunder|miss|you said|that move)\b/i.test(clean))) {
    const own = history.map((move,index)=>({move,ply:index+1})).reverse().find(item=>item.move.color===human);
    if (own) return target(own.ply);
  }
  return target(viewedPly);
}
