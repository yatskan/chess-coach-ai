import type {Color} from 'chess.js';
import {analysisKey} from './analysis';
import type {PositionLearning} from './positionLearning';

export interface LearningAttempt {id:string;before:string[];after:string[];root:string[];learner:Color;hint:PositionLearning}
export function follows(path:readonly string[],prefix:readonly string[]):boolean {
  return path.length>=prefix.length && prefix.every((san,index)=>path[index]===san);
}
export function activeAttempt(attempt:LearningAttempt|undefined,moves:readonly string[]):LearningAttempt|undefined {
  return attempt && follows(attempt.after,attempt.root) && attempt.after.length===attempt.before.length+1 && analysisKey(attempt.after.slice(0,-1))===analysisKey(attempt.before) && follows(moves,attempt.after) ? attempt:undefined;
}
