import {analysisKey} from './analysis';

export interface PositionedQuestion {id:string;moves:readonly string[];viewedMoves?:readonly string[];proposal?:{root:readonly string[]};error?:string;intent?:'position'|'proposal'|'attempt'}
// Prospective ideas belong to their starting board, never to an unplayed move.
export function questionPosition(question:PositionedQuestion):readonly string[]{
 if(question.error)return question.viewedMoves??question.moves;
 if(question.proposal)return question.proposal.root;
 if(question.intent==='proposal')return question.moves.slice(0,-1);
 return question.moves;
}
export function questionsByPosition<T extends PositionedQuestion>(questions:readonly T[],played:readonly string[]):Map<string,T[]>{
 const result=new Map<string,T[]>();
 for(const question of questions){
  const path=questionPosition(question);
  if(path.length>played.length||!path.every((san,index)=>played[index]===san))continue;
  const key=analysisKey(path);result.set(key,[...result.get(key)??[],question]);
 }
 return result;
}
export function groupCoachingMoves<T extends {ply:number}>(entries:readonly T[]):{number:number;entries:T[]}[]{
 const result:{number:number;entries:T[]}[]=[];
 for(const entry of entries){const number=Math.ceil(entry.ply/2),last=result.at(-1);if(last?.number===number)last.entries.push(entry);else result.push({number,entries:[entry]});}
 return result;
}
