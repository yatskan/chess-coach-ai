import type {OpeningCourse,OpeningRoute} from './openingCourses';
import type {BookData} from './openings';
import {replay} from './game';
import {candidateIdea} from './positionCoach';
import {recordedOpeningNotes} from './recordedGameNotes';
import {decodeOpeningLessonRequest,type GeneratedOpeningLesson,type OpeningLessonRequest} from './openingLessonProtocol';

const normalize=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('’',"'").toLowerCase();
const positionKey=(fen:string)=>fen.split(' ').slice(0,4).join(' ');

function catalogueBranches(anchor:string[],book:BookData):OpeningLessonRequest['branches'] {
 const board=replay(anchor),fen=positionKey(board.fen());
 const choices=Object.entries(book.positions[fen] ?? {});
 return choices.slice(0,5).flatMap(([uci,index])=>{
  const first=board.moves({verbose:true}).find(move=>move.lan===uci);
  if(!first)return [];
  const path=book.paths?.[index];
  let moves=[...anchor,first.san];
  if(path){
   const history=replay(path).history({verbose:true});
   const ply=history.findIndex(move=>positionKey(move.before)===fen && move.lan===uci);
   if(ply>=0)moves=[...anchor,...history.slice(ply,ply+12).map(move=>move.san)];
  }
  const label=`${Math.floor(anchor.length/2)+1}${anchor.length%2?'...':'.'}${first.san}`;
  return [{id:`catalogue-${uci}`,name:`${label} · Opening book`,moves:moves.slice(0,24),note:candidateIdea(anchor,uci)}];
 });
}

export function openingLessonEvidence(course:OpeningCourse,book:BookData|null):OpeningLessonRequest|null {
 const name=course.variation ?? course.name;
 const bookIndex=book?.names.findIndex(([,title])=>normalize(title)===normalize(name)) ?? -1;
 const publicAnchor=book?.paths?.[bookIndex];
 // The source PGN, player details and chat never enter the opening lesson request.
 const publicRoutes=course.routes.filter(route=>!route.recorded && !['game','chosen-topic'].includes(route.id) && (
  !route.id.startsWith('book-') || book && replay(route.moves).history({verbose:true}).every(move=>
   book.positions[positionKey(move.before)]?.[move.lan]!==undefined)
 ));
 const explicit=publicRoutes.filter(route=>!route.id.startsWith('book-'));
 const reviewed=!!course.plans || !!course.readingGames?.length;
 const anchor=publicAnchor ? replay(publicAnchor).history():!course.variation && explicit[0] && (reviewed || !course.routes[0].recorded)
  ? explicit[0].moves.slice(0,12):[];
 if(!anchor.length || /^(?:Recorded opening|Opening unknown)$/.test(name))return null;
 const key=positionKey(replay(anchor).fen());
 const exact=reviewed ? publicRoutes:publicRoutes.filter(route=>
  route.id.startsWith('book-') || route.moves.length>=anchor.length && positionKey(replay(route.moves.slice(0,anchor.length)).fen())===key);
 const references=exact.length ? exact : !course.variation && !course.routes[0].recorded ? explicit:[];
 const branches:OpeningLessonRequest['branches']=references.slice(0,5).map(route=>({
   id:route.id,name:route.name,moves:route.moves.slice(0,24),note:route.idea.slice(0,500)||undefined,
 }));
 if(!branches.length && publicAnchor && book && anchor.length<24)branches.push(...catalogueBranches(anchor,book));
 const context=(course.plans ? [course.plans.white,course.plans.black,course.plans.watch]:recordedOpeningNotes(anchor))
  .filter(note=>note.length<=650).slice(0,3);
 return decodeOpeningLessonRequest({name,anchor:anchor.slice(0,24),branches,context:context.length ? context:undefined});
}

export function withGeneratedOpeningLesson(course:OpeningCourse,input:OpeningLessonRequest,lesson:GeneratedOpeningLesson):OpeningCourse {
 const plots=new Map(lesson.branches.map(branch=>[branch.id,branch.idea]));
 const catalogue:OpeningRoute[]=input.branches.filter(branch=>branch.id.startsWith('catalogue-')).map(branch=>({
  id:branch.id,name:branch.name,entryPly:input.anchor.length+1,moves:branch.moves,
  idea:branch.note ?? '',modelIdea:plots.get(branch.id),
 }));
 const examples:OpeningRoute[]=lesson.illustrations.map(({moves,idea},index)=>({
  id:`illustration-${index+1}`,name:`Illustration · ${moves[0]}`,entryPly:input.anchor.length+1,
  moves:[...input.anchor,...moves],idea,
 }));
 return {...course,generatedFor:input.name,modelPlans:{white:lesson.white,black:lesson.black,watch:lesson.watch},
  routes:[...course.routes.map(route=>plots.has(route.id) ? {...route,modelIdea:plots.get(route.id)}:route),...catalogue,...examples]};
}
