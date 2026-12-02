import {Chess,type Move} from 'chess.js';
import {analysisKey,type Observation,type MoveAssessment,type Score} from './analysis';
export interface EvaluationPoint {ply:number;san:string;score:Score}
export function evaluationPoints(moves:readonly string[],observations:ReadonlyMap<string,Observation>,assessments:ReadonlyMap<string,MoveAssessment>):EvaluationPoint[]{
 const board=new Chess(),path:string[]=[],points:EvaluationPoint[]=[];let last:Move|undefined;
 for(let ply=0;ply<=moves.length;ply++){
  const key=analysisKey(path),observation=observations.get(key),a=assessments.get(key);
  const assessed=a&&last&&a.key===key&&a.beforeFen===last.before&&a.afterFen===board.fen()&&a.move===last.lan&&a.mover===last.color&&a.best.key===analysisKey(path.slice(0,-1))&&a.best.fen===last.before&&a.best.depth>=16&&a.played.depth===a.best.depth&&a.played.move===last.lan?a.played.score:undefined;
  const score=assessed??(observation?.key===key&&observation.fen===board.fen()&&observation.depth>=12?observation.lines[0]?.score:undefined);
  if(score)points.push({ply,san:path.at(-1)??'Starting position',score});
  if(ply<moves.length){last=board.move(moves[ply]);path.push(last.san);}
 }
 return points;
}
export function graphY(score:Score):number {const cp=score.kind==='cp'?score.value:score.winner==='w'?400:-400;return 70-Math.max(-400,Math.min(400,cp))/400*58;}
