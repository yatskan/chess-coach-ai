import type {Color} from 'chess.js';
import {replay} from './game';
import {openingLesson} from './openingLessons';
import {candidateIdea} from './positionCoach';

// Progress follows the legal history, not a rotating set of canned greetings.
export function openingNarrative(moves:readonly string[],human:Color):string[]{
 const current=openingLesson(moves);if(!current||!moves.length)return [];
 const before=moves.slice(0,-1),previous=openingLesson(before),board=replay(moves),last=board.history({verbose:true}).at(-1)!;
 const notation=`${last.color==='b'?'...':''}${last.san}`,sameFamily=previous?.name===current.name;
 const actor=last.color==='w'?'White':'Black';
 const fact=candidateIdea(before,last.lan)??`${last.color===human?'You':actor} ${last.color===human?'continue':'continues'} with ${notation}.`;
 if(sameFamily){
  if(current.name==='King’s Knight Opening'&&last.san==='Nc6')return [`Black answers the attack on e5 with ...Nc6, developing a knight while defending that pawn. ${human==='w'?'You can now choose how to develop your king’s bishop.':'Now watch where White puts the king’s bishop; that choice will shape the opening.'}`];
  return [fact];
 }
 if(current.name==='Open Game')return ['Both sides have claimed the center with their e-pawns. We have an Open Game, and the next choices will shape how the pieces develop.'];
 const transition=previous
  ?current.name==='Italian Game'&&last.san==='Bc4'?"With Bc4, we now have what’s called the Italian Game.":`And with ${notation}, we move into the ${current.name}.`
  :`This is the ${current.name}.`;
 return [transition,fact];
}
