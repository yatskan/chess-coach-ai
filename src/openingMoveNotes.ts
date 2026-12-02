import {replay} from './game';import {candidateIdea} from './positionCoach';import type {OpeningRoute} from './openingCourses';
import type {MoveAssessment} from './analysis';import {moveErrorText} from './moveExplanation';
const pieces:Record<string,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
export function openingMoveNote(path:readonly string[],route:OpeningRoute,assessments:ReadonlyMap<string,MoveAssessment>=new Map()):string {
 const error=moveErrorText(path,assessments,route.examples);if(error)return error;
 const board=replay(path),last=board.history({verbose:true}).at(-1);if(!last)return route.idea;
 const index=path.length,reviewed=route.notes?.[index];if(reviewed)return reviewed;
 const before=replay(path.slice(0,-1)),purpose=candidateIdea(path.slice(0,-1),last.lan),actor=last.color==='w'?'White':'Black';
 let extra='';
 if(last.isKingsideCastle()||last.isQueensideCastle())extra='With the king moved, compare which central files the rooks can now use and which pawn cover still needs protection.';
 else if(last.captured){const previous=before.history({verbose:true}).at(-1);extra=previous?.captured&&previous.to===last.to?'This is a recapture, so compare the resulting pawn structure and piece activity rather than counting it as a free piece.':'Before treating this as a lasting gain, check the opponent’s recaptures and any forcing check.';}
 else if(last.piece==='p'){
  const old=before.board().flat().filter(p=>p?.color===last.color&&p.type==='p').map(p=>p!.square),now=board.board().flat().filter(p=>p?.color===last.color&&p.type==='p').map(p=>p!.square);
  if(last.to==='c6'||last.to==='c3')extra='This supports a possible central d-pawn advance, but occupies a square a knight might otherwise use. The move order determines which development plan fits.';
  else if(last.to==='g6'||last.to==='g3')extra='The intended bishop development is along the long diagonal. Its influence will change when the central pawns move or exchange.';
  else if(last.to==='a6'||last.to==='a3')extra=`This restricts the opponent’s pieces on ${last.color==='b'?'b5':'b4'}. It is still a pawn move, so compare that useful restriction with the time needed to develop.`;
  else if(old.length===now.length)extra='A pawn advance cannot be taken back. Compare both the space gained and the squares it leaves available to the opponent.';
 }
 else if(last.piece==='n'||last.piece==='b'){
  const home=last.from[1]===(last.color==='w'?'1':'8');extra=home?'Compare this development square with the available central pawn breaks and the opponent’s immediate replies.':'This piece has already moved before. Its new activity or threat needs to justify the time spent moving it again.';
 }
 else if(last.piece==='k')extra='The king’s safety now depends on its surrounding pieces and escape squares. Check the opponent’s forcing moves before treating this as a comfortable destination.';
 else if(last.piece==='r')extra='The rook needs an open or opening file and a target. Compare the line it occupies with the position of the opposing king and pawns.';
 else if(last.piece==='q')extra='Check the opponent’s forcing replies and whether a queen exchange changes the king’s safety.';
 return [purpose??`${actor} places the ${pieces[last.piece]} on ${last.to}.`,extra].filter(Boolean).join(' ');
}
