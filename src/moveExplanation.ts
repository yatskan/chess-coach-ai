import {analysisKey,formatScore,type MoveAssessment} from './analysis';
import {criticalMoment,errorGrade,type CriticalMoment} from './criticalMoments';
import {replay} from './game';
import {errorExplanation} from './errorExplanation';
import {legalLine} from './coach';
import {formatPairs,groupVariation} from './movePairs';
import type {StudyVariation} from './variations';

export interface ReviewedMoveSource {
 evidence:readonly MoveAssessment[];
 notes?:readonly {key:string;lead:string;details:string[]}[];
}

export function recordedErrorLines(path:readonly string[],assessment:MoveAssessment|undefined):StudyVariation[] {
 if(!assessment || !errorGrade(path,assessment))return [];
 const best=assessment.best.lines[0],root=path.slice(0,-1);
 if(best.depth!==assessment.best.depth)return [];
 const cause=errorExplanation(path,assessment);
 const lines:StudyVariation[]=[];
 for(const [role,line,first,label] of [
  ['played',assessment.played,assessment.move,'After the mistake'],
  ['better',best,best.move,'Stronger alternative'],
 ] as const){
  if(!first || line.pv[0]!==first)continue;
  const checked=legalLine(assessment.beforeFen,line.pv,10)?.split(' ');
  if(!checked?.[0] || checked.length!==Math.min(line.pv.length,10))continue;
  lines.push({id:role,label,moves:[...root,...checked],start:root.length,role,
   idea:role==='played' ? cause?.summary:cause?.alternative});
 }
 return lines.length===2 && lines.some(line=>line.moves.length>root.length+1) ? lines:[];
}

function reviewedNote(path:readonly string[],assessment:MoveAssessment,sources:readonly ReviewedMoveSource[]){
 for(const source of sources){
  const note=source.notes?.find(note=>note.key===assessment.key),original=source.evidence.find(item=>item.key===assessment.key);
  // A changed recommended move needs a new review of an authored comparison.
  if(note && errorGrade(path,original) && original!.best.lines[0].move===assessment.best.lines[0].move)return note;
 }
}

// A grade and a description of a move's normal purpose are different claims.
// Reviewed strategic causes take priority; geometric detectors cover other positions.
export function moveErrorMoment(path:readonly string[],assessments:ReadonlyMap<string,MoveAssessment>,sources:readonly ReviewedMoveSource[]=[]):CriticalMoment|null {
 const key=analysisKey(path),a=assessments.get(key),grade=errorGrade(path,a);if(!grade)return null;
 const explanation=errorExplanation(path,a);
 const note=reviewedNote(path,a!,sources) ?? (explanation?.preferSummary ? {lead:explanation.summary,
  details:explanation.summary.includes(explanation.details) ? []:[explanation.details]}:undefined);
 if(note){
  const best=a!.best.lines[0].score,played=a!.played.score;
  return {label:`${Math.ceil(path.length/2)}${path.length%2?'.':'...'}${path.at(-1)}`,grade:grade.label,lead:note.lead,details:note.details,
   comparison:`Stronger play: ${formatScore(best)} · played move: ${formatScore(played)} (White’s perspective, depth ${a!.best.depth})`,
   loss:best.kind==='cp'&&played.kind==='cp'?Math.max(0,(best.value-played.value)*(a!.mover==='w'?1:-1)):300};
 }
 return criticalMoment(path,a,true);
}

export function recordedErrorReply(path:readonly string[],assessments:ReadonlyMap<string,MoveAssessment>,sources:readonly ReviewedMoveSource[],
  options:{more:boolean;hint:boolean;imported?:boolean;overview?:boolean;previousAnswer?:string}):string|null {
 const assessment=assessments.get(analysisKey(path)),grade=errorGrade(path,assessment);
 if(!assessment || !grade)return null;
 const explanation=errorExplanation(path,assessment);
 if(options.hint)return explanation?.hint ?? 'Compare how the opponent could respond before and after this move.';
 const authored=reviewedNote(path,assessment,sources);
 if(options.imported){
  if(options.overview)return authored ? `${grade.label} (${grade.symbol}). ${authored.lead}`:
   explanation ? `${grade.label} (${grade.symbol}). ${explanation.lead}`:`${grade.label} (${grade.symbol}). The reason for this grade still needs a closer look.`;
  if(!options.more && authored)return [authored.lead,...authored.details].join(' ');
  if(!options.more && explanation)return explanation.summary;
  const overview=authored ? [authored.lead,...authored.details].join(' '):explanation?.summary ?? '';
  const previous=`${overview}\n${options.previousAnswer ?? ''}`;
  const detail=[explanation?.followUp,explanation?.details,explanation?.alternative,explanation?.reply]
   .find(text=>text && !previous.includes(text));
  if(options.more && detail)return detail;
  if(options.more)return 'Would you like to look at what the opponent can do next or what the alternative changes?';
  return 'I can show the two continuations. I don’t yet have a clear explanation of what makes the difference in this position.';
 }
 if(!options.more){
  if(!authored && explanation)return `${grade.label} (${grade.symbol}). ${explanation.summary}`;
  return moveErrorText(path,assessments,sources);
 }
 if(!authored && explanation?.details && explanation.details!==explanation.summary)return explanation.details;
 const before=path.slice(0,-1),best=assessment.best.lines[0];
 const line=(pv:readonly string[],first:string|null|undefined)=>{
  if(!first || pv[0]!==first)return '';
  const checked=legalLine(assessment.beforeFen,pv,4);
  const moves=checked ? checked.split(' '):[];
  return moves.length===Math.min(pv.length,4) ? formatPairs(groupVariation([...before,...moves],before.length)):'';
 };
 const played=line(assessment.played.pv,assessment.move),alternative=line(best.pv,best.move);
 return played && alternative && best.depth===assessment.best.depth
  ? `${!options.more ? `${grade.label} (${grade.symbol}). `:''}Compare ${played} with ${alternative}. The lines show how the two choices can play out.`
  : 'The current review gives a grade, but the lines are incomplete. There isn’t enough checked detail for a deeper explanation.';
}

export function moveErrorText(path:readonly string[],assessments:ReadonlyMap<string,MoveAssessment>,sources:readonly ReviewedMoveSource[]=[]):string|null {
 const a=assessments.get(analysisKey(path)),grade=errorGrade(path,a);if(!grade)return null;
 const moment=moveErrorMoment(path,assessments,sources);
 if(moment)return [`${moment.grade} (${grade.symbol}). ${moment.lead}`,...moment.details].join(' ');
 // An explicitly incomplete explanation beats fabricated praise or a score-drop story.
 const best=a!.best.lines[0].move,alternative=best?replay(path.slice(0,-1)).move(best).san:null;
 return `${grade.label} (${grade.symbol}) · explanation not yet verified.${alternative?` Compare ${alternative} with ${path.at(-1)} in this position.`:''}`;
}
