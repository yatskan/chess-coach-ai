import {errorExplanation} from './errorExplanation';
import { describeMove } from './coach';
import { moveLabel } from './coachTarget';
import { inspectTactic,tacticHint,tacticStepText } from './tacticalEvidence';
import type { Exploration } from './exploration';
import {lessonEvidence} from './lessonEvidence';
import {replay} from './game';
import {referencePath,type MoveReference} from './variations';

export function guideOverview(branch:Exploration):{overview:string;details?:string} {
  if(branch.replyLesson)return {overview:branch.overview ?? '',details:branch.details};
  if(branch.verificationId && branch.variations?.some(line=>line.role!=='illustration' && line.check?.state!=='ready')) {
    const lesson=branch.teaching,explanation=lesson && errorExplanation(lesson.moves,lesson.assessment,lesson.human);
    if(explanation)return {overview:explanation.summary,details:explanation.details};
    return {overview:branch.variations.some(line=>line.check?.state==='unavailable') ? 'The continuation check could not finish. Only checked moves are shown.':'Checking the continuation before recommending its moves.'};
  }
  const facts=branch.teaching?.mode==='consequence' ? lessonEvidence(branch):null;
  const lesson=branch.teaching,explanation=lesson && facts && errorExplanation(lesson.moves,lesson.assessment,lesson.human,facts);
  const root=lesson && !explanation ? errorExplanation(lesson.moves,lesson.assessment,lesson.human):null;
  return explanation ? {overview:explanation.summary,details:branch.verificationId?explanation.details:branch.details ?? branch.overview} :
    {overview:root?.summary || branch.overview || (lesson ? 'Let’s compare the played move with the checked alternative.' : 'Let’s look at this position together.'),details:root?.details ?? branch.details};
}

export function guideNarration(branch:Exploration):string {
  const lesson=branch.teaching,facts=lessonEvidence(branch);
  const root=lesson && inspectTactic(lesson.assessment);
  if(lesson?.mode==='alternative' && branch.activeVariation==='main' && branch.cursor===lesson.moves.length) {
    const alternative=errorExplanation(lesson.moves,lesson.assessment,lesson.human)?.alternative;
    if(alternative)return alternative;
  }
  if(branch.replyLesson && lesson && root && branch.cursor>lesson.moves.length) {
    const index=branch.cursor-lesson.moves.length-1;
    const exact=root.steps.slice(0,index+1).length===index+1 && root.steps.slice(0,index+1).every((step,offset)=>branch.moves[lesson.moves.length+offset]===step.san);
    if(exact)return index===0 ? '' : tacticStepText(root,index,lesson.human);
  }
  if(lesson && root && branch.cursor===lesson.moves.length && branch.moves.slice(0,branch.cursor).join(' ')===lesson.moves.join(' '))
    return lesson.mode==='hint' ? errorExplanation(lesson.moves,lesson.assessment,lesson.human)?.hint ?? '':errorExplanation(lesson.moves,lesson.assessment,lesson.human)?.summary ?? '';
  const exchange=facts?.exchangeLesson ?? root?.exchangeLesson;
  const selected=branch.variations?.find(line=>line.id===branch.activeVariation);
  if(exchange && selected?.role==='illustration') {
    if(branch.cursor===selected.start)return `The pawn has just captured on ${exchange.exchange.to}. The knight on ${exchange.pin.square} looks ready to recapture, but it shields the queen from the bishop. Click Next to test that recapture.`;
    const move=branch.moves[branch.cursor-1];
    if(move===exchange.unsafe.san)return `${exchange.unsafe.label} is legal, but moving the knight off ${exchange.pin.square} opens the diagonal from ${exchange.pin.attacker} to the queen on ${exchange.pin.queen}.`;
    if(move===exchange.punishment.san)return `${exchange.punishment.label} takes the exposed queen. This is why the knight could not recapture safely; this branch illustrates the mistake, not a recommendation.`;
  }
  if(exchange && selected?.role==='better') {
    const move=branch.moves[branch.cursor-1];
    if(move===exchange.alternative.san)return `${exchange.alternative.label} settles the central pawn exchange before developing another piece. Compare which queen becomes a target in the two lines.`;
    if(move===exchange.development?.san)return `${exchange.development.label} develops the bishop while attacking the opposing queen. Here the developing move gains time rather than letting the opponent develop against the queen.`;
  }
  const support=facts?.consequences?.blockedKnightChallenge ?? root?.consequences?.blockedKnightChallenge;
  if(support && selected?.role==='better') {
    const move=branch.moves[branch.cursor-1];
    if(move===support.challenge)return `${support.challenge} attacks the knight on ${support.knight} with a pawn. The bishop stays out of that pawn's way; compare this with the bishop attack in the game.`;
    if(support.recovery && move===support.recovery.line[2])return `${move} recovers the pawn on ${support.recovery.square} in this comparison, after the knight has retreated. This is the opportunity the bishop move gave up.`;
  }
  const recovery=facts?.consequences?.missedPawnRecovery ?? root?.consequences?.missedPawnRecovery;
  if(recovery && selected?.role==='better' && branch.moves[branch.cursor-1]===recovery.recovery)
    return `${recovery.recovery} recovers the advanced pawn on ${recovery.pawn} before it can capture on ${recovery.square}${recovery.check?' with check':''}. Compare that with the later pawn trade in the game continuation.`;
  const fork=facts?.consequences?.checkingFork ?? root?.consequences?.checkingFork;
  if(fork?.preparation?.prevention && selected?.role==='better') {
    const resource=fork.preparation.prevention,move=branch.moves[branch.cursor-1];
    if(move===resource.move.replace(/^\d+\.{1,3}/,''))return `${move} controls ${resource.square} with a pawn. The approach ${root?.steps[0]?.san} could be met by ${resource.capture}, so the same fork route is less effective.`;
  }
  const tempo=facts?.consequences?.centralTempo ?? root?.consequences?.centralTempo;
  if(tempo && selected?.role==='illustration' && selected.id==='pawn-counterplay') {
    if(branch.cursor===selected.start)return `The pawn on ${tempo.alternative.pawn} attacks the knight on ${tempo.alternative.target}. This counter-threat comes from using a pawn to recapture.`;
    if(branch.cursor===selected.start+1)return `The central advance attacks the knight on ${tempo.knight}, but the knight on ${tempo.alternative.target} is also under attack. ${tempo.alternative.capture} is a legal reply.`;
    if(branch.cursor===selected.start+2)return `${tempo.alternative.capture} takes the knight on ${tempo.alternative.target}. White advanced in the center while leaving that knight attacked. That is the counterplay supplied by the pawn recapture.`;
  }
  if(tempo && selected?.role==='better' && branch.moves[branch.cursor-1]===tempo.alternative.move)
    return `${tempo.alternative.move} creates a pawn attack on the knight on ${tempo.alternative.target}. The same central advance would allow ${tempo.alternative.capture}, so this recapture gives counterplay as well as taking the pawn.`;
  if(lesson && facts) {
    const focus=lesson.moves.length;
    if(lesson.mode==='hint' && branch.cursor===focus)return tacticHint(facts,lesson.human);
    const alternative=branch.variations?.find(line=>line.id===branch.activeVariation)?.role==='better';
    if(lesson.mode==='consequence' && !alternative || lesson.mode==='alternative' && branch.activeVariation && branch.activeVariation!=='main') {
      if(branch.cursor===focus)return `We’re looking at the position after ${facts.label}. The continuation starts with ${facts.steps[0]?.label}. Click Next to see the reply on the board.`;
      if(branch.cursor>focus && facts.steps[branch.cursor-focus-1])return tacticStepText(facts,branch.cursor-focus-1,lesson.human);
    }
  }
  if(branch.focusPly && branch.cursor===branch.focusPly-1)return `This is the position before ${moveLabel(branch.moves.slice(0,branch.focusPly))}. Click Next to replay that move and look at what it changes.`;
  if(branch.cursor===0)return `We’re at the starting position. Click Next to see ${branch.moves[0] ?? 'the first move'}, then step through the moves with me.`;
  const moves=branch.moves.slice(0,branch.cursor),description=describeMove({moves,book:null,human:branch.perspective});
  return `${moveLabel(moves)}. ${description}${branch.cursor===branch.moves.length && !lesson ? ' That’s the end of this example. You can go back through it or return to your game.':''}`;
}

export function guideFollowUp(branch:Exploration,reference:MoveReference):string {
  const line=branch.variations?.find(item=>item.id===reference.lineId);
  if(!line)return 'Choose a line to continue.';
  const path=referencePath([line],reference);
  if(path)return guideNarration({...branch,moves:line.moves,cursor:path.length,activeVariation:line.id}) || `Start with ${moveLabel(path)}.`;
  if(replay(line.moves).isGameOver())return 'This line has reached the end of the game.';
  if(line.role==='illustration')return 'This illustration ends here. Choose another line to keep going.';
  if(line.check?.state==='unavailable')return 'The next move could not be checked. You can retry the continuation.';
  return 'I’m checking the next reply. It will appear here as soon as it’s ready.';
}
