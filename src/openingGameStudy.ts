import {recordedErrorReply,moveErrorMoment} from './moveExplanation';
import type {Exploration} from './exploration';import type {OpeningExample} from './openingExamples';import type {OpeningRoute} from './openingCourses';import type {Annotation,MoveAssessment,Observation} from './analysis';import {analysisKey,annotateMove} from './analysis';import type {CriticalMoment} from './criticalMoments';import {openingMoveNote} from './openingMoveNotes';
import type {BrowserGame} from './browserGames';
import type {StudyVariation} from './variations';
import {asksForHint,asksForReason,asksForSolution,wantsReplyContinuation} from './coachIntent';
import {recordedOpeningNotes,recordedPositionContext,recordedPositionNote} from './recordedGameNotes';
import {asksAboutCurrentPosition,refersToPreviousAnswer} from './positionIntent';
import {moveLabel,numberedCoachMove,resolveCoachTarget} from './coachTarget';
import {qualifiedAssessment} from './analysisQueue';
import {englishRecordedNotes,isEnglishAttack} from './najdorfEnglish';
import {errorExplanation} from './errorExplanation';
import {isAcceleratedMaroczy,maroczyName,maroczyRecordedNotes} from './maroczyBind';
import {alienCourseData,alienName,isAlienGambit} from './alienGambit';
export interface OpeningGameStudy {game:OpeningExample;returnTo:Exploration;route:OpeningRoute;courseName:string;library?:boolean;openingNotes?:string[];sourceAnnotations?:ReadonlyMap<string,Annotation>}

export function recordedBrowserStudy(state:Exploration|null|undefined):OpeningGameStudy|undefined {
 for(let current=state;current;current=current.studyReturn) {
  if(current.openingGame?.library)return current.openingGame;
 }
}

export function recordedReasonTarget(question:string,state:Exploration,recorded:readonly string[],previous?:readonly string[]) {
 const direct=(asksForReason(question) || asksForHint(question)) &&
  (!!numberedCoachMove(question) || /\b(?:blunders?|mistakes?|inaccura\w*|miss(?:ed)?|(?:this|that|last) move)\b/i.test(question));
 if(direct)return resolveCoachTarget(question,state.moves,undefined,state.cursor,undefined,[recorded]);
 if(previous && !asksAboutCurrentPosition(question) && (refersToPreviousAnswer(question) || wantsReplyContinuation(question))) {
  return {moves:[...previous],label:moveLabel(previous)};
 }
}
export function startOpeningGame(state:Exploration,game:OpeningExample,route:OpeningRoute):Exploration {
 if(!state.lineStudy?.course || !route.examples?.some(example=>example.id===game.id))return state;
 return startGameStudy(state,{game,returnTo:state,route,courseName:state.lineStudy.course.name},[{id:'example',label:'Recorded game',start:0,moves:[...game.moves],role:'variation'}]);
}
export function startBrowserGame(state:Exploration,{game,opening,lines,sourceAnnotations}:BrowserGame):Exploration {
 const maroczy=isAcceleratedMaroczy(game.moves);
 const alien=isAlienGambit(game.moves);
 const name=alien ? alienName:maroczy && !/Accelerated Dragon.*Mar[oó]czy/i.test(opening ?? '') ? maroczyName:opening ?? 'Opening unknown';
 const route={id:'record',name,moves:game.moves,idea:'',notes:alien ? alienCourseData(game.moves).notes:maroczy ? maroczyRecordedNotes(game.moves):undefined};
 return startGameStudy(state,{game,returnTo:state,route,courseName:'Game study',library:true,openingNotes:recordedOpeningNotes(game.moves),sourceAnnotations},lines);
}
function startGameStudy(state:Exploration,study:OpeningGameStudy,lines:StudyVariation[]):Exploration {
 const {game,route}=study;
 return {...state,id:crypto.randomUUID(),openingGame:study,lineStudy:undefined,studyReturn:undefined,moves:[...game.moves],start:0,cursor:0,editable:false,guideActive:false,attempt:undefined,teaching:undefined,analysisRoot:undefined,explanation:undefined,verificationId:undefined,continuationProofs:[],savedLines:[],title:`${game.white} – ${game.black}`,origin:`opening-game-${game.id}`,variations:lines,activeVariation:'example',source:{white:game.white,black:game.black,date:game.date,url:game.source,relation:study.library?'From the game browser.':`A recorded example of ${route.name}.`},revision:state.revision+1};
}
export function returnToOpening(state:Exploration):Exploration {return state.openingGame ? {...state.openingGame.returnTo,revision:state.revision+1}:state;}
export function returnFromOpeningGameToAnalysis(state:Exploration):Exploration {const opening=state.openingGame?.returnTo;return opening?.studyReturn ? {...opening.studyReturn,revision:state.revision+1}:opening??state;}
export function gameLearningMoment(state:Exploration,assessments:ReadonlyMap<string,MoveAssessment>):CriticalMoment|null {
 return moveErrorMoment(state.moves.slice(0,state.cursor),assessments,state.openingGame?[state.openingGame.game]:[]);
}
export function gameStudyPositionOverview(state:Exploration,assessment:MoveAssessment|undefined,observation?:Observation):string[] {
 if(!state.openingGame?.library || !assessment)return [];
 const grade=annotateMove(assessment);
 if(!grade || !['mistake','blunder','miss'].includes(grade.kind))return [];
 const path=state.moves.slice(0,state.cursor);
 return qualifiedAssessment(path,assessment) && !errorExplanation(path,assessment) ? recordedPositionContext(path,observation):[];
}
export function gameStudyNote(state:Exploration,assessments:ReadonlyMap<string,MoveAssessment>):string {
 const study=state.openingGame;if(!study)return '';
 if(!state.cursor)return study.library ? '' : `Let’s follow ${study.game.white} – ${study.game.black} from the first move. ${study.route.plan?.white ?? study.route.idea} Compare the actual decisions with ${study.route.name}, rather than assuming that a named opening guarantees good play.`;
 const path=state.moves.slice(0,state.cursor),moment=gameLearningMoment(state,assessments);if(moment)return [moment.lead,...moment.details].join(' ');
 const englishNote=!study.library && isEnglishAttack(study.game.moves) && path.every((san,index)=>san===study.game.moves[index]) && englishRecordedNotes(study.game.moves)[state.cursor];
 if(englishNote)return englishNote;
 if(study.library){
  const assessment=assessments.get(analysisKey(path));
  const grade=qualifiedAssessment(path,assessment) ? annotateMove(assessment):null;
  if(grade?.detail && (grade.kind==='brilliant' || grade.kind==='great'))return `${moveLabel(path)}${grade.symbol} · ${grade.label}. ${grade.detail}`;
  const openingNote=path.every((san,index)=>san===study.game.moves[index]) ? study.route.notes?.[state.cursor]:undefined;
  return recordedErrorReply(path,assessments,[study.game],{more:false,hint:false,imported:true,overview:true}) ?? openingNote ?? recordedPositionNote(path) ?? '';
 }
 return openingMoveNote(path,{...study.route,notes:undefined,examples:[study.game]},assessments);
}
export function gameStudyReply(state:Exploration,moves:readonly string[],assessments:ReadonlyMap<string,MoveAssessment>,question:string,more=false,observation?:Observation,previousAnswer?:string):string {
 const study=state.openingGame!;
 if(/\b(?:mistakes?|blunders?|turning points?|critical)\b/i.test(question)&&!(/\d+\.{1,3}|\b(?:this|that|last|why)\b/i.test(question))){
  const moments=study.game.moves.flatMap((_,index)=>{const path=study.game.moves.slice(0,index+1),grade=annotateMove(assessments.get(analysisKey(path))),moment=gameLearningMoment({...state,moves:study.game.moves,cursor:index+1},assessments);return moment&&grade&&['mistake','blunder','miss','inaccuracy'].includes(grade.kind)?[`${moment.label}: ${moment.lead}`]:[];});
  return moments.length?moments.join('\n\n'):'Select a move to check it more deeply. I do not have a verified turning point for this game yet.';
 }
 const current={...state,moves:[...moves],cursor:moves.length};
 const hint=asksForHint(question);
 if(study.library && !hint && (/\b(?:opening|traps?)\b|\b(?:this|the) variation\b/i.test(question) || !moves.length && /\b(?:plans?|ideas?)\b/i.test(question))){
  return study.openingNotes?.join('\n\n') || 'I don’t have a reviewed overview for this opening yet.';
 }
 const positionQuestion=study.library && !hint && (asksAboutCurrentPosition(question) || /\b(?:both sides|both players)\b/i.test(question)) &&
  !/\b(?:why|mistake|blunder|inaccuracy)\b/i.test(question);
 if(positionQuestion){
  const context=recordedPositionContext(moves,observation);
  if(context.length)return context.join(' ');
 }
 if(more || hint || /\b(?:why|wrong|bad|mistake|blunder|inaccur|move|explain)\w*/i.test(question)){
  const error=recordedErrorReply(moves,assessments,[study.game],{more,hint,imported:study.library,previousAnswer});
  if(error)return error;
 }
 if(/\b(?:opening|variation|plan|ideas?)\b/i.test(question)&&study.route.plan)return `${study.courseName} · ${study.route.name}. White’s plan: ${study.route.plan.white} Black’s plan: ${study.route.plan.black} Watch for: ${study.route.plan.watch}`;
 const note=gameStudyNote(current,assessments);
 if(study.library && !hint && (asksForSolution(question) || wantsReplyContinuation(question))){
  const context=recordedPositionContext(moves,observation);
  if(context.length)return context.join(' ');
 }
 return note || (moves.length ? `I haven’t found a concrete explanation for ${moves.at(-1)} in this position yet.` : (study.openingNotes?.join('\n\n') || 'Select a move to discuss its position.'));
}
