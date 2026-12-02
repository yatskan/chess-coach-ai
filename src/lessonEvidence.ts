import {inspectTactic} from './tacticalEvidence';
import type {Exploration} from './exploration';
import {replay} from './game';

export function lessonEvidence(branch:Exploration) {
  const lesson=branch.teaching;if(!lesson)return null;
  const lines=branch.variations;
  if(!branch.verificationId || !lines)return inspectTactic(lesson.assessment);
  if(lines.some(line=>line.role!=='illustration' && line.check?.state!=='ready'))return null;
  const played=lines.find(line=>line.role==='played' || line.role==='variation');
  const best=lines.find(line=>line.role==='better');
  const pv=(moves:readonly string[])=>replay(moves).history({verbose:true}).slice(lesson.moves.length-1).map(move=>move.lan);
  return inspectTactic(lesson.assessment,{played:played ? pv(played.moves):[],best:best ? pv(best.moves):[]});
}

// A root explanation is already supported by the completed move assessment.
// Keep it available while separately verifying future demonstration moves.
// Once that check finishes, use its facts or retain an explicit failure.
export function conversationLessonEvidence(branch:Exploration) {
  if(branch.variations?.some(line=>line.role!=='illustration' && line.check?.state==='checking'))return undefined;
  return lessonEvidence(branch);
}
