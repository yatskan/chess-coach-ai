import {qualifiedAssessment} from './analysisQueue';
import {describeMove,type CoachContext} from './coach';
import {moveLabel,numberedCoachMove} from './coachTarget';
import {asksForHint,asksForReason,asksForSolution,challengesAssessment,wantsReplyContinuation} from './coachIntent';
import {errorExplanation} from './errorExplanation';
import {errorGrade} from './criticalMoments';
import {replay} from './game';
import type {CoachRequest,CoachTopic,CoachTurn} from './localCoachProtocol';
import {candidateIdea} from './positionCoach';
import {checkedSquareFacts} from './positionInquiry';
import {asksAboutCurrentPosition,asksAboutSquare,asksForPlan,defenseWithPiece,refersToPreviousAnswer,supportedSquare} from './positionIntent';
import {inspectTactic,tacticStepText} from './tacticalEvidence';

function includesGameRecord(text:string):boolean {
  return /\[(?:Event|Site|Date|Round|White|Black|Result|FEN)\s+"/i.test(text) ||
    [...text.matchAll(/\b\d+\.(?!\.)\s*(?=[KQRBNa-hO])/g)].length>=4 ||
    /(?:[1-8pnbrqkPNBRQK]+\/){7}[1-8pnbrqkPNBRQK]+\s+[wb]\s/.test(text);
}

export function coachTopic(question:string):CoachTopic {
  if(asksForSolution(question) || wantsReplyContinuation(question))return 'continuation';
  if(asksForPlan(question))return 'plan';
  if(asksForReason(question) || challengesAssessment(question))return 'reason';
  return 'position';
}

export function coachFocus(question:string,previous?:CoachTurn):Pick<CoachRequest,'topic'|'followUp'> & {subject:string} {
  const followUp=!!previous && !numberedCoachMove(question) && !asksAboutCurrentPosition(question) && !asksAboutSquare(question) &&
    !/\b(?:my|black(?:’s|'s)?|white(?:’s|'s)?) (?:last )?move\b/i.test(question) &&
    (refersToPreviousAnswer(question) || wantsReplyContinuation(question) || asksForSolution(question));
  const asksAboutGrade=asksForReason(question) && /\b(?:inaccuracy|mistake|blunder|miss)\b/i.test(question);
  const topic=followUp && !asksForSolution(question) && !wantsReplyContinuation(question) && !asksAboutGrade ? previous.topic:coachTopic(question);
  const subject=followUp && !asksForSolution(question) ? previous.subject ?? previous.question:question;
  return {topic,followUp,subject};
}

function checkedAlternative(context:CoachContext):string|undefined {
  const assessment=context.assessment;
  if(!assessment || !qualifiedAssessment(context.moves,assessment))return;
  const best=assessment.best.lines[0];
  if(!best.move || best.depth!==assessment.best.depth || best.pv[0]!==best.move)return;
  try {
    const first=context.moves.slice(0,-1),board=replay(first);
    return `The position search preferred ${moveLabel([...first,board.move(best.move).san])}.`;
  } catch { /* The guide checks any further moves at their own positions. */ }
}

export function localCoachEvidence(context:CoachContext,question:string,position:string,reply:string,options:{
  hintOnly?:boolean;previous?:CoachTurn;guideFacts?:readonly string[];
}={}):CoachRequest|undefined {
  if(options.hintOnly || asksForHint(question) || supportedSquare(question) || defenseWithPiece(question) || includesGameRecord(question) ||
    /^(?:I’m still checking|Give me a moment to check|Checking that move|I need to recheck)/.test(reply))return;
  const previous=options.previous && !includesGameRecord(options.previous.question) && !includesGameRecord(options.previous.subject ?? '') ? options.previous:undefined;
  const {topic,followUp,subject}=coachFocus(question,previous);
  const reveal=asksForSolution(question) || followUp && wantsReplyContinuation(question) && asksForSolution(subject);
  if(followUp && asksForHint(subject) && !reveal)return;
  const discussExchange=topic!=='plan' && (reveal || wantsReplyContinuation(question) ||
    /\b(?:tak(?:e|ing)|captur(?:e|ing)|recaptur(?:e|ing)|trad(?:e|ing)|exchange)\b/i.test(question));
  const facts:string[]=[];
  const explanation=topic==='plan' ? null:errorExplanation(context.moves,context.assessment,context.human,context.checkedFacts);
  // A legal continuation can show what happens. Only causal evidence answers why a move was weak.
  const assessedReason=topic==='reason' && !!errorGrade(context.moves,context.assessment);
  if(assessedReason && !explanation)return;
  // The structured answer supplies checked ideas when it has them. Its status messages are not evidence.
  const groundedReply=reply && !asksAboutSquare(question) && !/^(?:I can help with a hint|I haven’t found|I don’t have|I need to recheck|Explanation unavailable)/.test(reply);
  if(groundedReply && (!followUp || topic==='plan' || topic==='reason')) {
    // Keep each plan with the board fact that motivates it.
    if(assessedReason)facts.push(reply);
    else if(topic==='plan')facts.push(...reply.split(/\n\n+/));
    else facts.push(...reply.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).filter(sentence=>!sentence.endsWith('?')));
  }
  if(!assessedReason)facts.push(...checkedSquareFacts(context.moves,question,discussExchange),...(followUp ? checkedSquareFacts(context.moves,subject,discussExchange):[]));
  if(topic!=='plan') {
    if(topic!=='reason')facts.push(...options.guideFacts ?? []);
    if(explanation && topic==='reason' && !groundedReply)facts.push(explanation.lead);
    const assessment=context.assessment;
    const tactic=assessment && qualifiedAssessment(context.moves,assessment) &&
      (context.checkedFacts===undefined ? inspectTactic(assessment) : context.checkedFacts);
    if(tactic && topic==='reason' && tactic.steps[0]?.mate)facts.push(tacticStepText(tactic,0,context.human));
    if(tactic && topic==='continuation' && !reveal) {
      const limit=wantsReplyContinuation(question) ? 4:2;
      for(let index=0;index<Math.min(limit,tactic.steps.length);index++)facts.push(tacticStepText(tactic,index,context.human));
    }
    if(reveal) {
      const alternative=checkedAlternative(context);
      if(alternative)facts.push(alternative);
      if(explanation?.alternative)facts.push(explanation.alternative);
    }
    // A move-purpose fact is useful for open questions about the move. Avoid recapping it for
    // material objections, explicit squares, and plans.
    const aboutMove=/\b(?:moves?|knight|bishop|pawn|rook|king|queen|changed|happened|develop)\b/i.test(subject);
    if(aboutMove && topic==='position' && !facts.length) {
      const last=replay(context.moves).history({verbose:true}).at(-1);
      if(last) {
        const idea=candidateIdea(context.moves.slice(0,-1),last.lan);
        if(idea)facts.push(idea);
        facts.push(describeMove(context));
      }
    }
  }
  const repeat=/\b(?:repeat|again|rephrase|plain english|what do you mean)\b/i.test(question);
  const priorAnswer=followUp && !repeat ? previous?.answer.toLowerCase():'';
  const distinct=[...new Set(facts.map(fact=>fact.trim()))].filter(fact=>fact && fact.length<=700 && !priorAnswer?.includes(fact.toLowerCase())).slice(0,12);
  if(!distinct.length)return;
  return {question,position,topic,followUp,previous:followUp ? previous:undefined,facts:distinct};
}
