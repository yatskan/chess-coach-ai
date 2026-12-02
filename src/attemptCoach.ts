import {annotateMove,analysisKey,type MoveAssessment,type Observation} from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import {replay} from './game';
import {activeAttempt,type LearningAttempt} from './learningAttempts';
import {positionHint,structuralCandidate,structuralClue,structuralProgress} from './positionHints';
import {candidateIdea,positionReply} from './positionCoach';
import {inspectTactic,tacticLead,pieceNames} from './tacticalEvidence';
import {learningRequest,type PositionLearning} from './positionLearning';
import {moveLabel} from './coachTarget';

export interface AttemptContext {attempt:LearningAttempt;moves:readonly string[];assessment?:MoveAssessment;observation?:Observation;lessonObservation?:Observation;error?:string;learning?:PositionLearning}
export interface AttemptFeedback {state:'checking'|'good'|'refine'|'retry'|'unavailable';title:string;text:string;question:string;canExplore:boolean}
function legalEvidence(assessment:MoveAssessment):boolean {
  return [assessment.best.lines[0],assessment.played].every(line=>{
    if(!line?.move || line.pv[0]!==line.move)return false;
    try {const board=replay(assessment.best.key ? assessment.best.key.split(' '):[]);for(const uci of line.pv)board.move(uci);return true;}catch{return false;}
  });
}
function replyFocus(context:AttemptContext):{text:string;question:string}|undefined {
  const {attempt,moves}=context;if(moves.length!==attempt.after.length+1)return;
  const board=replay(moves),reply=board.history({verbose:true}).at(-1)!,chosen=replay(attempt.after).history({verbose:true}).at(-1)!;
  const who=reply.color==='w' ? 'White':'Black';
  if(reply.captured && board.moves({verbose:true}).some(move=>move.to===reply.to && move.captured))return {
    text:`${who}’s ${reply.san} takes the ${pieceNames[reply.captured]} on ${reply.to}.`,
    question:`Can you recapture on ${reply.to} safely while making a piece more active?`};
  if(chosen.captured && !reply.captured && board.get(chosen.to)?.color===chosen.color && board.get(chosen.to)?.type===chosen.piece)return {
    text:`${who} has not recaptured the ${pieceNames[chosen.piece]} you moved to ${chosen.to}. That piece is still active in this continuation.`,question:'How could you use that activity while keeping the piece safe?'};
  const idea=candidateIdea(attempt.after,reply.lan);if(!idea)return;
  return {text:idea,question:positionHint(moves,0,context.observation).prompts[0] ?? 'What has this reply changed?'};
}
export function attemptFeedback(context:AttemptContext):AttemptFeedback|null {
  const {attempt,assessment,moves}=context;
  if(!activeAttempt(attempt,moves))return null;
  const canExplore=!replay(moves).isGameOver();
  const title=`Let’s look at ${moveLabel(attempt.after)}`,base={title,text:'',question:'',canExplore:false};
  if(!qualifiedAssessment(attempt.after,assessment))return {...base,state:context.error ? 'unavailable':'checking'};
  if(!legalEvidence(assessment!))return {...base,state:'unavailable'};
  const checked=assessment!,board=replay(attempt.after),last=board.history({verbose:true}).at(-1)!,grade=annotateMove(checked);
  const error=grade && ['inaccuracy','mistake','blunder','miss'].includes(grade.kind);
  const continuation=structuralProgress(attempt.root,moves,context.lessonObservation);
  const reply=continuation ? undefined:replyFocus(context);
  const beforeProgress=structuralProgress(attempt.root,attempt.before,context.lessonObservation);
  if(error) {
    const facts=inspectTactic(checked),first=facts?.steps[0],clue=structuralClue(attempt.before,checked.best.lines[0].move!,checked.best);
    const retreat=clue && first?.from===clue.target && first.piece===clue.piece && first.color===clue.color ? `${last.san} lets ${clue.color==='w' ? 'White':'Black'} move the ${pieceNames[first.piece]} away from ${first.from} to ${first.to}${board.isCheck() ? ' while answering your check':''}. That changes the central exchange you were investigating.`:undefined;
    const cause=retreat || facts && tacticLead(facts,attempt.learner);
    const hint=beforeProgress?.question ?? positionHint(attempt.before,Math.min(2,attempt.hint.hintStep+1),checked.best).notes.join(' ');
    const text=(reply ? `${reply.text} At your earlier decision point: ${cause ?? hint}`:cause) || (grade!.kind==='inaccuracy' ? `There is more to investigate before settling on ${last.san}. ${hint}`:`Reconsider ${last.san} with this in mind: ${hint}`);
    return {...base,state:grade!.kind==='inaccuracy' ? 'refine':'retry',text,question:cause ? hint:'What would you change about your idea?',canExplore};
  }
  if(board.isCheckmate())return {...base,state:'good',text:`Yes—${last.san} is checkmate. The king is attacked and has no legal escape.`,question:'',canExplore:false};
  if(board.isDraw())return {...base,state:'good',text:`${last.san} ends the position in a draw.`,question:'',canExplore:false};
  const structure=structuralClue(attempt.before,last.lan,checked.best);
  const idea=continuation?.text ?? reply?.text ?? (structure ? `${last.san} can draw the ${structure.square} pawn onto ${structure.target}${structure.doubled ? `, creating doubled pawns on the ${structure.file}-file and weakening ${structure.pawn}`:` and weakening ${structure.pawn}`}.`:candidateIdea(attempt.before,last.lan));
  const exact=checked.best.lines[0].move===last.lan;
  return {...base,state:'good',text:`${structure || continuation?.lever ? 'Yes—that finds the idea.':exact ? 'That works.':'That is a sound option too.'}${idea ? ` ${idea}`:''}`,
    question:continuation?.question ?? reply?.question ?? (structure ? `If ${last.color==='w' ? 'Black':'White'} recaptures, what would your next idea be?`:`What could ${board.turn()==='w' ? 'White':'Black'} try against your idea, and how would you respond?`),canExplore:canExplore && !!(structure || continuation)};
}
export function attemptQuestion(question:string):boolean {
  return /\b(?:why|explain|right|wrong|correct|good|work|worked|idea|hint|next|reply|replies|variation|continuation|because|understand|tell me more|doubled|defend)\b/i.test(question);
}
export function attemptReply(context:AttemptContext,question:string):string {
  const feedback=attemptFeedback(context);if(!feedback)return 'Choose the position after your trial move to discuss it.';
  if(feedback.state==='checking')return 'Checking this move in the position where it was proposed…';
  if(feedback.state==='unavailable')return 'The move comparison is unavailable. Retry move feedback to continue.';
  const action=learningRequest(question);
  if(action==='moves' || action==='scores')return [feedback.text,positionReply(context.moves,context.attempt.learner,context.observation,question,context.learning)].join(' ');
  if((action==='hint' || action==='more-hint') && feedback.state!=='good') {
    const before=structuralProgress(context.attempt.root,context.attempt.before,context.lessonObservation);
    return before?.question ?? positionHint(context.attempt.before,Math.min(2,context.attempt.hint.hintStep+1),context.assessment?.best).notes.join(' ');
  }
  if(/\b(?:why|explain|understand|more detail|tell me more)\b/i.test(question)) {
    const assessment=context.assessment!,last=replay(context.attempt.after).history({verbose:true}).at(-1)!;
    const progress=structuralProgress(context.attempt.root,context.moves,context.lessonObservation);
    if(feedback.state==='good') {
      const structure=structuralCandidate(context.attempt.before,last.lan,assessment.best);
      if(progress)return `${progress.text} ${progress.lever ? 'This is pressure on the changed center, not a guaranteed material win. We can test how the other side defends or exchanges.':'This is the structural change your exchange was aiming for. A pawn challenge can put the new pawn under pressure while keeping your pieces available for other jobs.'} ${progress.question}`;
      const reply=replyFocus(context);if(reply)return `${reply.text} At the position where you tried ${last.san}: ${structure ?? candidateIdea(context.attempt.before,last.lan) ?? ''} ${reply.question}`;
      if(structure)return `${structure} The piece trade is even in material. Its point is to change Black’s pawn support, rather than win a knight outright. ${feedback.question}`.replace('Black’s',last.color==='w' ? 'Black’s':'White’s').replace('win a knight outright',`win a ${pieceNames[last.captured!]} outright`);
    } else {
      const facts=inspectTactic(assessment),first=facts?.steps[0];
      if(first?.captured && facts?.consequences?.capture?.index===0 && facts.materialGain>0)return `${feedback.text} After your move, the ${pieceNames[first.piece]} on ${first.from} can capture the ${pieceNames[first.captured]} on ${first.to}. Check that landing square before committing to the idea. ${feedback.question}`;
    }
  }
  return [feedback.text,feedback.question].filter(Boolean).join(' ');
}

export function attemptRequest(question:string,attempt:LearningAttempt,resolved:readonly string[]):boolean {
  if(!attemptQuestion(question))return false;
  if(/\b(?:opening|theory|book|eval|evaluation|score)\b/i.test(question) && !/\b(?:why|right|wrong|worked)\b/i.test(question))return false;
  const historical=/\b\d+(?:\.{1,3}|…)\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|\b(?:white|black|opponent|computer|my)(?:[’']s)? (?:last )?move\b|\b(?:was|played|you said)\b.*\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]/i.test(question);
  return !historical || analysisKey(resolved)===analysisKey(attempt.after);
}
