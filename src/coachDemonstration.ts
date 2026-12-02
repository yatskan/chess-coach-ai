import {errorExplanation} from './errorExplanation';
import { annotateMove } from './analysis';
import { qualifiedAssessment } from './analysisQueue';
import { openingLesson } from './openingLessons';
import { bookMoves } from './openings';
import { replay } from './game';
import type { CoachContext } from './coach';
import type { Demonstration } from './exploration';
import { asksForSolution,asksForConsequence,asksForReason,asksForHint,challengesAssessment,challengesRecommendation } from './coachIntent';
import { inspectTactic,tacticExplanation } from './tacticalEvidence';
import {studyVariations} from './variations';
import {opponentOpportunity,replyIdea} from './opponentOpportunity';
export { asksForRelated } from './coachIntent';
function continuation(prefix:readonly string[],pv:readonly string[]):string[] {
  const board=replay(prefix);const moves=[...prefix];
  for(const uci of pv) {
    try{const move=board.move(uci);moves.push(move.san);}catch{return [...prefix];}
  }
  return moves;
}
export function coachDemonstration(context:CoachContext,question='',comment=''):Demonstration|null {
  if(context.intent==='position')return null;
  const assessment=qualifiedAssessment(context.moves,context.assessment) ? context.assessment : undefined;
  const grade=annotateMove(assessment);
  const error=grade && ['mistake','blunder','miss','inaccuracy'].includes(grade.kind);
  const facts=context.checkedFacts===undefined?inspectTactic(assessment):context.checkedFacts;
  const explanation=errorExplanation(context.moves,assessment,context.human,context.checkedFacts);
  const correcting=!!context.offeredLine && challengesRecommendation(question) && !!error;
  if(error && !explanation && asksForReason(question) && !challengesAssessment(question) && !asksForSolution(question) && !correcting)return null;
  const compareAlternative=!!explanation?.alternative && !asksForHint(question) && (asksForReason(question) || asksForSolution(question));
  if(!correcting && !compareAlternative && error && assessment && facts && (challengesAssessment(question) || asksForConsequence(question,context.human,assessment.mover)) && !facts.missedMate && facts.steps.length) {
    const demo:Demonstration={title:facts.exchangeLesson ? `Why ${facts.label} misses an opportunity`:`Why ${facts.label} gives ${context.human && facts.beneficiary===context.human ? 'you' : facts.beneficiary==='w' ? 'White':'Black'} a chance`,
      moves:[...context.moves,...facts.steps.map(step=>step.san)],start:context.moves.length,focusPly:context.moves.length,perspective:context.human,
      alternatives:[continuation(context.moves.slice(0,-1),assessment.best.lines[0].pv)],overview:explanation?.summary ?? '',details:explanation?.details,
      teaching:{mode:'consequence',moves:[...context.moves],human:context.human,assessment}};
    if(facts.exchangeLesson)demo.variations=[...studyVariations(demo),{id:'unsafe-recapture',label:'Illustration: unsafe recapture',role:'illustration',start:context.moves.length+1,moves:continuation(context.moves.slice(0,-1),facts.exchangeLesson.illustration)}];
    if(facts.consequences?.centralTempo) {
      const tempo=facts.consequences.centralTempo;
      const counter=continuation(context.moves.slice(0,-1),[assessment.best.lines[0].move!,facts.steps[0].lan,tempo.alternative.capture]);
      if(counter.length===context.moves.length+2)demo.variations=[...studyVariations(demo),{id:'pawn-counterplay',label:'Illustration: the pawn counter-threat',role:'illustration',start:context.moves.length,moves:counter}];
    }
    return demo;
  }
  if(correcting || compareAlternative || asksForSolution(question) || error && facts?.missedMate && asksForConsequence(question,context.human,assessment?.mover)) {
    if(!assessment)return null;
    const before=context.moves.slice(0,-1),moves=continuation(before,assessment.best.lines[0]?.pv ?? []);
    if(moves.length===before.length)return null;
    return {title:correcting ? 'Correcting my continuation':'Compare the better move',moves,start:before.length,focusPly:before.length+1,perspective:context.human,
      alternatives:[continuation(context.moves,assessment.played.pv.slice(1))],overview:explanation?.alternative ?? (facts?.missedMate ? tacticExplanation(facts,context.human) : 'This is the alternative the engine preferred before the move. Step through it to compare the resulting position.'),
      teaching:{mode:'alternative',moves:[...context.moves],human:context.human,assessment,offeredLine:correcting ? context.offeredLine:undefined}};
  }
  if(/\b(opening|theory|book|main line|mainline)\b/i.test(question) || !error && comment.includes('opening began')) {
    const lesson=openingLesson(context.moves);
    if(lesson)return {title:lesson.name,moves:replay(lesson.line).history(),start:0,overview:lesson.idea,perspective:context.human};
    if(context.book) {
      const matches=bookMoves(replay(context.moves),context.book),last=[...matches.keys()].at(-1);
      if(last!==undefined)return {title:matches.get(last)!.name,moves:context.moves.slice(0,last+1),start:0,overview:'Let’s replay the opening moves and look at development and the center.',perspective:context.human};
    }
  }
  if(asksForReason(question) && !assessment)return null;
  if(context.moves.length && (error || /\b(why|hint|move|mistake|blunder|miss)\b/i.test(question)))
    return {title:`Look at ${context.moves.length ? `${Math.ceil(context.moves.length/2)}${context.moves.length%2 ? '.':'...'}${context.moves.at(-1)}`:''}`,
      moves:[...context.moves],start:context.moves.length-1,focusPly:context.moves.length,perspective:context.human,hintOnly:asksForHint(question),
      overview:facts && error ? explanation?.hint ?? '' : 'Let’s replay the move you’re asking about.',
      teaching:assessment && error ? {mode:'hint',moves:[...context.moves],human:context.human,assessment}:undefined};
  return null;
}

// Opening a demonstration is an explicit request to see its line. Chat stays hint-first.
// A specific no-spoiler request is the exception and still offers a deliberate reveal.
export function openedDemonstration(demo:Demonstration):Demonstration {
  const lesson=demo.teaching;
  if(lesson?.mode!=='hint' || demo.hintOnly)return demo;
  return coachDemonstration({moves:lesson.moves,assessment:lesson.assessment,human:lesson.human,book:null},'show the continuation') ?? demo;
}

// Describe the line that actually opens, including the reveal of a hint card.
export function demonstrationLabel(demo:Demonstration):string {
  const opened=openedDemonstration(demo),lesson=opened.teaching;
  if(lesson?.mode==='consequence')return lesson.human && lesson.assessment.mover!==lesson.human ? 'Review the continuation':`Show ${lesson.assessment.mover==='w'?'Black':'White'}’s response`;
  if(lesson?.mode==='alternative')return 'Compare the stronger move';
  return 'Replay on the board';
}

export function opponentReplyDemonstration(context:CoachContext):Demonstration|null {
  if (!context.human) return null;
  const opportunity=opponentOpportunity(context.moves,context.human,context.assessment);
  if (!opportunity?.suggestion || !context.assessment) return null;
  const demo=coachDemonstration(context,'show the continuation');
  if (!demo || demo.teaching?.mode!=='consequence') return null;
  const firstPly=context.moves.length+1;
  return {...demo,title:`Why ${opportunity.suggestion.label} works`,overview:replyIdea(context.moves,opportunity),focusPly:firstPly,replyLesson:true,
    variations:studyVariations(demo).map(line=>{
      if (line.role==='illustration') return line;
      const known=line.start+1;
      const moves=line.moves.slice(0,known);
      const target=line.start+(line.id==='main' ? 8:4);
      return {...line,moves,check:{known,target,state:replay(moves).isGameOver() ? 'ready':'checking'},sourceMoves:line.moves};
    })};
}
