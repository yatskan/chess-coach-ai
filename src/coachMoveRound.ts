import type {Color} from 'chess.js';
import type {Annotation} from './analysis';
import {analysisKey} from './analysis';
import type {BookData} from './openings';
import {openingDiscussion,type OpeningDiscussion} from './openingCoach';
import type {CoachMode} from './coach';
import {recentReviewPlies,type ReviewState} from './analysisQueue';

export interface TimelineComment {index:number;key:string;san:string;text:string}
export interface RoundEntry {key:string;ply:number;san:string;moves:string[];opening:OpeningDiscussion|null;comment?:TimelineComment}
export const moveRoundStart=(plies:number)=>Math.max(0,Math.floor((plies-1)/2)*2);

export function coachReviewSettled(ply:number,total:number,status:ReviewState|undefined,hasAssessment:boolean):boolean {
 return hasAssessment || status==='ready' || status==='unavailable' || ply<=total-recentReviewPlies;
}

// Stable prefixes let a manual question attach even when a move has no automatic note.
export function gameMoveCoaching(moves:readonly string[],human:Color,book:BookData|null,annotations:ReadonlyMap<number,Annotation>,comments:readonly TimelineComment[],mode:CoachMode,ready?:(ply:number)=>boolean):RoundEntry[]{
 const byMove=new Map(comments.map(comment=>[comment.index,comment]));
 return moves.map((san,index)=>{
  const path=moves.slice(0,index+1);
  const settled=mode!=='none' && (ready?.(index+1) ?? true);
  const error=['mistake','blunder','miss'].includes(annotations.get(index)?.kind??'');
  const opening=settled&&!error ? openingDiscussion(path,human,book):null,comment=settled ? byMove.get(index):undefined;
  return {key:analysisKey(path),ply:index+1,san,moves:path,opening,comment:opening?undefined:comment};
 });
}

// Retained for callers that need just the current full move.
export function currentMoveRound(moves:readonly string[],human:Color,book:BookData|null,annotations:ReadonlyMap<number,Annotation>,comments:readonly TimelineComment[],mode:CoachMode,ready?:(ply:number)=>boolean):RoundEntry[]{
 if(mode==='none')return [];
 return gameMoveCoaching(moves,human,book,annotations,comments,mode,ready).slice(moveRoundStart(moves.length)).filter(entry=>entry.opening||entry.comment);
}
