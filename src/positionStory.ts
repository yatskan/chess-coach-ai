import type {Color} from 'chess.js';
import {replay} from './game';
import {analysisKey,annotateMove,type MoveAssessment} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {openingAtPosition,type BookData} from './openings';
import {openingLesson,numberedLine} from './openingLessons';
import type {OpeningTopic} from './openingCoach';

export interface OpeningJourney {name:string;family:string;namedPly:number;departure?:number}
export interface PositionStory {summary:string;variation?:string;turningPoint?:string;verifiedError:boolean;details:string[];example?:OpeningTopic}
const key=(fen:string)=>fen.split(' ').slice(0,4).join(' ');
const label=(ply:number,san:string)=>`${Math.ceil(ply/2)}${ply%2 ? '.':'...'}${san}`;
export function openingJourney(moves:readonly string[],book:BookData|null):OpeningJourney|null {
  if(!book)return null;
  const board=replay([]);let result:OpeningJourney|null=null;
  for(const [index,san] of moves.slice(0,24).entries()) {
    const options=book.positions[key(board.fen())],move=board.move(san),named=openingAtPosition(board,book);
    if(named)result={name:named.name,family:named.name.split(':')[0],namedPly:index+1};
    else if(result && !result.departure && options && !options[move.lan])result.departure=index+1;
  }
  return result;
}

// Describe an actual missed pawn recovery, not a fictitious gain measured after the slip.
// A legal recovery existed; the same pawn then captured again and was recaptured in this history.
function pawnRecovery(moves:readonly string[],ply:number,assessment?:MoveAssessment) {
  const history=replay(moves).history({verbose:true}),move=history[ply-1],advance=history[ply],recapture=history[ply+1];
  if(!move || move.captured || advance?.piece!=='p' || !advance.captured || recapture?.captured!=='p' || recapture.to!==advance.to)return;
  const before=replay(moves.slice(0,ply-1));
  const recoveries=before.moves({verbose:true}).filter(item=>item.captured==='p' && item.to===advance.from);
  if(!recoveries.length || move.color===advance.color || move.color!==recapture.color)return;
  const matched=qualifiedAssessment(moves.slice(0,ply),assessment);
  const best=matched && recoveries.some(item=>item.lan===assessment!.best.lines[0].move);
  const error=!!best && ['mistake','blunder','miss'].includes(annotateMove(assessment)?.kind ?? '');
  return {error,text:`${label(ply,move.san)} ${error ? 'was the important slip: it passed up recovering':'left'} the advanced pawn on ${advance.from}. That pawn took another pawn on ${advance.to} before being captured.`};
}
export function positionStory(moves:readonly string[],human:Color,book:BookData|null,assessments:ReadonlyMap<string,MoveAssessment>=new Map()):PositionStory|null {
  if(replay(moves).isGameOver())return null;
  const journey=openingJourney(moves,book);if(!journey)return null;
  const variation=journey.name.slice(journey.family.length).replace(/^:\s*/,'');
  const namedMove=journey.namedPly>0 ? label(journey.namedPly,moves[journey.namedPly-1]):'';
  const summary=`This began as the ${journey.family}.${variation ? ` ${namedMove} led into the ${variation}.`:''}`;
  let turningPoint:string|undefined,verifiedError=false;
  const history=replay(moves).history({verbose:true});
  for(let ply=Math.max(1,journey.namedPly);ply+2<=Math.min(moves.length,24);ply++) {
    const fact=pawnRecovery(moves,ply,assessments.get(analysisKey(moves.slice(0,ply))));
    if(fact && (!turningPoint || fact.error)){turningPoint=fact.text;verifiedError=fact.error;if(fact.error)break;}
  }
  const lesson=openingLesson(moves),details:string[]=[];let example:OpeningTopic|undefined;
  if(lesson) {
    details.push(lesson.idea,`One reference setup is ${numberedLine(lesson.line)}. This is an example, not a forced continuation of your current position.`);
    const anchor=key(replay(lesson.anchor).fen());let at=-1;
    for(let ply=lesson.anchor.length;ply<=moves.length;ply++)if(key(replay(moves.slice(0,ply)).fen())===anchor){at=ply;break;}
    if(at>=0 && lesson.line.length>lesson.anchor.length)example={id:'reference',label:'Usual opening setup',explanation:[lesson.idea],study:{root:[...moves.slice(0,at)],prefix:lesson.line.slice(lesson.anchor.length),label:'Study a usual setup',explanation:`A reference ${lesson.name} setup. ${lesson.idea}`}};
  }
  if(journey.departure && !verifiedError)details.push(`${label(journey.departure,moves[journey.departure-1])} is outside this local reference line. That alone does not make it a mistake.`);
  return {summary,variation:variation||undefined,turningPoint,verifiedError,details,example};
}

export function storyQuestion(question:string):boolean {
  return /\b(?:opening|usual lines?|how (?:did|have) we (?:get|got)|how.*position.*(?:arise|happen)|deviat\w*|where.*(?:wrong|mistake)|earlier.*(?:slip|mistake))\b/i.test(question) && !/\b\d+\.{1,3}|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|\b(?:my|black|white|opponent)(?:[’']s)? (?:last )?move\b/.test(question);
}
