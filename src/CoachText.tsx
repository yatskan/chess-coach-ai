import type { ReactNode } from 'react';
import {analysisKey} from './analysis';
import type {StudyVariation,MoveReference} from './variations';

const notation = /(?<![\w])(?:(?:O-O(?:-O)?[+#]?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)(?:[!?]{1,2})?|[!?]{1,2}|×)(?![\w])/g;

export function coachMovePly(text:string,index:number,token:string,moves:readonly string[]):number|undefined {
  const san=token.replace(/[!?]+$/,'');
  const numbered=/(\d+)(\.{1,3})\s*$/.exec(text.slice(0,index));
  if(numbered) {
    const ply=(Number(numbered[1])-1)*2+(numbered[2].length===1 ? 1:2);
    return moves[ply-1]===san ? ply:undefined;
  }
  // An unnumbered square could describe a target rather than a move. Don't guess.
  if(/^[a-h][1-8]$/.test(san))return undefined;
  const matches=moves.flatMap((move,i)=>move===san ? [i+1]:[]);
  return matches.length===1 ? matches[0]:undefined;
}

export function coachMoveReference(text:string,index:number,token:string,lines:readonly StudyVariation[],preferred='main'):MoveReference|undefined {
  const san=token.replace(/[!?]+$/,'');
  if(!/[a-h][1-8]|O-O/.test(san))return;
  const prefix=text.slice(0,index),numbered=/(\d+)(\.{1,3}|…)\s*$/.exec(prefix);
  if(!numbered && /^[a-h][1-8]$/.test(san) && /\b(on|from|to|at|square|target|defend\w*|attack\w*|protect\w*)\s*$/i.test(prefix))return;
  const candidates=lines.flatMap(line=>line.moves.flatMap((move,i)=>{
    const ply=i+1,numberedPly=numbered ? (Number(numbered[1])-1)*2+(numbered[2]==='.' ? 1:2):undefined;
    return move===san && (!numbered || numberedPly===ply) ? [{lineId:line.id,ply,path:analysisKey(line.moves.slice(0,ply))}]:[];
  }));
  const preferredMatches=candidates.filter(item=>item.lineId===preferred);
  const choices=preferredMatches.length ? preferredMatches:candidates;
  const unique=new Map(choices.map(item=>[item.path,item]));
  if(unique.size===1) {const item=unique.values().next().value!;return {lineId:item.lineId,ply:item.ply};}
}

export function CoachText({ text,moves=[],onMove,currentPly,variations,onReference,preferredLine='main' }: { text: string;moves?:readonly string[];onMove?:(ply:number)=>void;currentPly?:number;variations?:readonly StudyVariation[];onReference?:(reference:MoveReference)=>void;preferredLine?:string }) {
  const parts: ReactNode[] = [];
  let offset = 0;
  let referenceLine=preferredLine;
  for (const match of text.matchAll(notation)) {
    const index = match.index!;
    parts.push(text.slice(offset, index));
    const reference=variations && onReference ? coachMoveReference(text,index,match[0],variations,referenceLine):undefined;
    if(reference)referenceLine=reference.lineId;
    const ply=reference?.ply ?? (!onReference && onMove ? coachMovePly(text,index,match[0],moves):undefined);
    const path=reference ? variations!.find(line=>line.id===reference.lineId)!.moves:moves;
    parts.push(ply!==undefined ? <button type="button" className="coach-notation coach-inline-move" key={index} aria-label={`Show position after ${Math.ceil(ply/2)}${ply%2 ? '.':'...'}${path[ply-1]}`} aria-current={currentPly===ply && (!reference || path.slice(0,ply).join(' ')===moves.slice(0,ply).join(' ')) ? 'step':undefined} onClick={()=>reference ? onReference?.(reference):onMove?.(ply)}>{match[0]}</button> : <span className="coach-notation" key={index}>{match[0]}</span>);
    offset = index + match[0].length;
  }
  parts.push(text.slice(offset));
  return <>{parts}</>;
}
