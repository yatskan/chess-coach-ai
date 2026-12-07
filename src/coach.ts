import {asksAboutSquare,asksForPlan} from './positionIntent';
import {squareQuestionReply} from './positionInquiry';
import {errorExplanation} from './errorExplanation';
import {criticalMoment} from './criticalMoments';
import { Chess, type Color } from 'chess.js';
import { annotateMove, analysisKey, formatScore, winPercent, type MoveAssessment, type Observation } from './analysis';
import { replay } from './game';
import {comparedCoachRecommendation,moveLabel} from './coachTarget';
import { bookMoves, type BookData } from './openings';
import { numberedLine, openingLesson } from './openingLessons';
import { asksForBetterAlternative,asksForSolution,asksForConsequence,asksForReason,asksForHint,challengesAssessment,challengesRecommendation,mentionsMaterialEdge } from './coachIntent';
import { inspectTactic,tacticHint,tacticLead,tacticQuestion,tacticExplanation,tacticSummary,type TacticEvidence } from './tacticalEvidence';
import {namedOpeningReply,openingDiscussion,openingTopicReply,usesOpeningDiscussion} from './openingCoach';
import {attemptReply,type AttemptContext} from './attemptCoach';
import {structuralCandidate} from './positionHints';
import type {PositionLearning} from './positionLearning';
import {formatErrorComment} from './errorComment';
import {positionReply,positionRequest,candidateIdea,positionBrief} from './positionCoach';
import {storyQuestion,type PositionStory} from './positionStory';
import {materialPositionText} from './positionPlan';
import {compareRecommendedMove} from './recommendationComparison';

export type CoachMode = 'none' | 'light' | 'heavy';
export interface CoachContext {
  moves: readonly string[];
  assessment?: MoveAssessment;
  observation?: Observation;
  book: BookData | null;
  human?: Color;
  viewed?:{moves:readonly string[];observation?:Observation;label?:string};
  offeredLine?:string;
  checkedFacts?:TacticEvidence|null;
  explainMore?:boolean;
  intent?:'position'|'proposal'|'attempt';
  analyzingPosition?:boolean;
  learning?:PositionLearning;
  attemptContext?:AttemptContext;
  story?:PositionStory|null;
}
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const side = (color: string) => color === 'w' ? 'White' : 'Black';
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

// Every displayed continuation is replayed through the rules library.
export function legalLine(fen: string, pv: readonly string[], limit = 6): string {
  const board = new Chess(fen);
  const result: string[] = [];
  for (const uci of pv.slice(0, limit)) {
    try { const move = board.move(uci); if (!move) break; result.push(move.san); }
    catch { break; }
  }
  return result.join(' ');
}

export function openingContext(moves: readonly string[], data: BookData | null) {
  if (!data || !moves.length) return null;
  const board = replay(moves);
  const history = board.history({ verbose: true });
  const last = history.at(-1)!;
  const matches = bookMoves(board, data);
  const latest = [...matches.values()].at(-1);
  const options = data.positions[positionKey(last.before)];
  const departure = !!options && !options[last.lan];
  const alternatives: string[] = [];
  if (departure) for (const [uci, index] of Object.entries(options)) {
    try {
      const candidate = new Chess(last.before).move(uci);
      if (!candidate || !data.names[index]) continue;
      const source = new Chess();
      const path = data.paths?.[index] ?? [];
      let line = candidate.san;
      for (let offset = 0; offset < path.length; offset++) {
        if (positionKey(source.fen()) === positionKey(last.before) && path[offset] === uci) {
          line = legalLine(last.before, path.slice(offset), 6) || line;
          break;
        }
        source.move(path[offset]);
      }
      alternatives.push(`${line} (${data.names[index][1]})`);
    } catch { /* Never trust a dataset edge as a legal move without checking. */ }
  }
  return { name: latest?.name ?? null, route: numberedLine(moves.slice(0, ([...matches.keys()].at(-1) ?? -1) + 1)), departure, alternatives };
}

function evidence(context: CoachContext) {
  const board = replay(context.moves);
  const last = board.history({ verbose: true }).at(-1);
  const assessment = context.assessment;
  // A cached result is useful only for this exact legal path and move.
  const valid = last && assessment?.key === analysisKey(context.moves) && assessment.beforeFen === last.before &&
    assessment.afterFen === last.after && assessment.move === last.lan && assessment.mover === last.color &&
    assessment.best.key === analysisKey(context.moves.slice(0, -1)) && assessment.best.depth >= 16 && assessment.played.depth === assessment.best.depth ? assessment : undefined;
  const annotation = annotateMove(valid);
  const grade = annotation && ['blunder','mistake','miss','inaccuracy'].includes(annotation.kind) ? annotation : null;
  return { board, last, assessment: valid, grade, annotation };
}

export function describeMove(context: CoachContext): string {
  const { board, last } = evidence(context);
  if (!last) return 'Choose a move in the history to discuss that position.';
  const actor = context.human ? last.color === context.human ? 'You' : 'The computer' : side(last.color);
  const parts = [`${actor} played ${last.san}, moving the ${names[last.piece]} from ${last.from} to ${last.to}.`];
  if (last.captured) parts.push(`It captured a ${names[last.captured]}${last.isEnPassant() ? ' en passant' : ''}.`);
  if (last.promotion) parts.push(`The pawn promoted to a ${names[last.promotion]}.`);
  if (last.isKingsideCastle() || last.isQueensideCastle()) parts.push('Castling moves both the king and rook.');
  else if ((last.piece === 'n' || last.piece === 'b') && last.from[1] === (last.color === 'w' ? '1' : '8')) parts.push('That gets another piece into the game.');
  const before = new Chess(last.before);
  const centralGains = (['d4','e4','d5','e5'] as const).filter(square => board.isAttacked(square,last.color) && !before.isAttacked(square,last.color));
  const centralLosses = (['d4','e4','d5','e5'] as const).filter(square => square!==last.to && !board.isAttacked(square,last.color) && before.isAttacked(square,last.color));
  if (centralGains.length) parts.push(`${side(last.color)} now controls ${centralGains.join(' and ')} in the center.`);
  if (centralLosses.length) parts.push(`${side(last.color)} no longer attacks ${centralLosses.join(' and ')} in the center.`);
  if (board.isCheckmate()) parts.push('This is checkmate: the king is attacked and there is no legal escape.');
  else if (board.isCheck()) parts.push(`${side(board.turn())} is in check and must answer it.`);
  else if (board.isDraw()) parts.push('The game is drawn.');
  return parts.join(' ');
}

function hint(context: CoachContext): string {
  const {assessment,grade}=evidence(context);
  if(!grade)return '';
  return errorExplanation(context.moves,assessment,context.human,context.checkedFacts)?.hint ?? '';
}
function reason(context:CoachContext):string {
  const explanation=errorExplanation(context.moves,evidence(context).assessment,context.human,context.checkedFacts);
  return explanation?.alternative ? explanation.summary:explanation?.lead ?? '';
}

export function criticalBest(context: CoachContext): boolean {
  const { assessment } = evidence(context);
  if (!assessment || assessment.best.depth < 16 || assessment.played.depth !== assessment.best.depth) return false;
  const [first, second] = assessment.best.lines;
  if (first?.move !== assessment.move || !second) return false;
  if (first.score.kind === 'mate') return first.score.winner === assessment.mover && (second.score.kind !== 'mate' || second.score.winner !== assessment.mover);
  if (second.score.kind !== 'cp') return false;
  const sign = assessment.mover === 'w' ? 1 : -1;
  return winPercent(first.score.value * sign) - winPercent(second.score.value * sign) >= 10;
}

export function openingExplanation(context: CoachContext): string {
  const opening = openingContext(context.moves, context.book);
  const lesson = openingLesson(context.moves);
  if (lesson) return `Your opening began as the ${lesson.name}. A typical line is ${numberedLine(lesson.line)}.

${lesson.idea}`;
  if (!opening?.name) return 'I don’t have a named line for this position. Let’s focus on getting your pieces active, keeping the king safe and checking for threats.';
  return `Your opening began as ${opening.name}: ${opening.route}.

The useful starting point is the center: which pawns can you support or challenge? Then find active squares for your knights and bishops and get ready to castle.`;
}

export function coachComment(context: CoachContext, mode: CoachMode): string | null {
  if (mode === 'none' || !context.moves.length) return null;
  const { grade, assessment, last, annotation } = evidence(context);
  const opening = openingContext(context.moves, context.book);
  const exceptional = annotation?.kind === 'great' || annotation?.kind === 'brilliant' ? annotation : null;
  const strong = exceptional || criticalBest(context),moment=criticalMoment(context.moves,assessment);
  if (mode === 'light') {
    if (context.human && last?.color !== context.human && !moment) return null;
    if (!assessment || (!grade && !strong && !(opening?.departure && opening.name))) return null;
    // Studying a selected inaccuracy always explains it when supported. Automatic
    // Light interruptions retain their separate significant-loss attention rule.
    if (grade?.kind === 'inaccuracy' && (!moment || moment.loss<120)) return null;
  }
  const parts: string[] = exceptional && last ? [`${last.san}${exceptional.symbol} · ${exceptional.label}. ${exceptional.detail}`] : [];
  if(moment)return [grade?formatErrorComment(grade,moment.lead):moment.lead,...moment.details.slice(0,moment.loss>=100?1:0)].filter(Boolean).join('\n\n');
  if (grade) {
    const facts=inspectTactic(assessment),comment=formatErrorComment(grade,facts ? tacticLead(facts,context.human):null);
    if(!comment)return null;
    parts.push(comment);
    const question=facts && tacticQuestion(facts);if(question)parts.push(question);
  } else {
    const idea=last && candidateIdea(context.moves.slice(0,-1),last.lan);
    const brief=positionBrief(context.moves,context.human,context.observation);
    if(idea)parts.push(idea);else if(brief.notes[0])parts.push(brief.notes[0]);
    if(!parts.length)return null;
    if(brief.prompts[0])parts.push(brief.prompts[0]);
  }
  return parts.join('\n\n');
}

// Light is a teaching interruption, not a running commentary on both players.
export function coachTimeline(contexts: readonly CoachContext[], mode: CoachMode, settled?:(index:number)=>boolean): { index: number; text: string }[] {
  const result: { index: number; text: string }[] = [];
  let lastInterruption = -Infinity;
  let openingMentioned = false;
  contexts.forEach((context, index) => {
    if(settled && !settled(index))return;
    const { grade } = evidence(context);
    const departure = openingContext(context.moves, context.book)?.departure;
    const text = coachComment(context, mode);
    if (!text) return;
    if (mode === 'light') {
      const prior=Math.max(0,index-5);
      if(!grade && settled && contexts.slice(prior,index).some((_,offset)=>!settled(prior+offset)))return;
      if (!grade && departure && openingMentioned) return;
      if (!grade && index - lastInterruption < 6) return;
      if (!grade && departure) openingMentioned = true;
      lastInterruption = index;
    }
    result.push({ index, text });
  });
  return result;
}

export function discussAssessment(context:CoachContext,question=''):string {
  const {assessment,grade}=evidence(context);
  if(!assessment)return `I’m still checking the comparison for ${context.moves.at(-1) ?? 'this move'}. I need the position before the move and the stronger alternative to answer that.`;
  const best=assessment.best.lines[0],played=assessment.played;
  if(!best.move)return 'I don’t have a verified alternative to compare with this move yet.';
  if(best.score.kind!=='cp' || played.score.kind!=='cp') {
    const facts=inspectTactic(assessment);
    return facts ? tacticExplanation(facts,context.human):'This comparison involves a mating line; a small centipawn advantage is not the deciding evidence here.';
  }
  const sign=assessment.mover==='w' ? 1:-1;
  const loss=Math.max(0,(best.score.value-played.score.value)*sign)/100;
  const facts=context.checkedFacts===undefined ? inspectTactic(assessment):context.checkedFacts,san=context.moves.at(-1)!;
  const bestSan=replay(context.moves.slice(0,-1)).move(best.move!).san;
  const parts:string[]=[];
  const material=mentionsMaterialEdge(question) && materialPositionText(context.moves,context.human);
  if(material)parts.push(`Yes. ${material}`);
  if(played.score.value*sign<0 && Math.abs(played.score.value)<200)parts.push('You’re right that a modest disadvantage is different from a decisive loss.');
  if(!grade)parts.push(`The current comparison doesn’t support an error label for ${san}.`);
  else if(played.score.value*sign>0)parts.push('You can still have the better position after giving up a much larger advantage.');
  const number=`${Math.ceil(context.moves.length/2)}${assessment.mover==='w' ? '.':'...'}`;
  parts.push(`${number}${bestSan} was evaluated at ${formatScore(best.score)}, while ${number}${san} was evaluated at ${formatScore(played.score)} in the same position and at the same search depth. That is about ${loss.toFixed(1)} pawns of evaluation given up. Material is only one part of that assessment.`);
  const viewed=context.viewed,observation=viewed?.observation;
  if(viewed && observation?.key===analysisKey(viewed.moves) && observation.fen===replay(viewed.moves).fen() && observation.lines[0])
    parts.push(`At the position you selected${viewed.label ? ` in the ${viewed.label.toLowerCase()}`:''}, the separate evaluation is ${formatScore(observation.lines[0].score)}. That is the position after those replies, not the original comparison between ${san} and ${bestSan}.`);
  else parts.push('The score at the end of an example is for that later position. It can differ from the move comparison as the position and search change.');
  const explanation=errorExplanation(context.moves,assessment,context.human,context.checkedFacts);
  if(explanation && !facts?.comparison?.bishopTrade && !facts?.chase)parts.unshift(explanation.summary);
  else if(facts?.comparison?.bishopTrade) {
    const who=context.human===assessment.mover ? 'you':'the player who moved';
    const final=new Chess(facts.steps.at(-1)?.afterFen ?? facts.afterFen),bishopCount=final.board().flat().filter(piece=>piece?.color===facts.beneficiary && piece.type==='b').length;
    parts.push(`The useful difference to examine is the bishop exchange: ${bishopCount===2 ? `the played line leaves ${assessment.mover==='w' ? 'Black':'White'} with both bishops, while `:''}${facts.comparison.bishopTrade.line} trades off the bishop from ${facts.comparison.bishopTrade.from}. Compare those positions to see what ${who} could preserve.`);
  } else if(facts?.chase)parts.push(`The concrete issue is the attack on the ${names[facts.chase.piece]} on ${facts.chase.target}${facts.chase.abandoned ? ` and its defense of ${facts.chase.abandoned}`:''}. We can compare that sequence with ${bestSan}.`);
  return parts.join(' ');
}

export function coachReply(context: CoachContext, question: string): string {
  if(!context.intent){
    const namedOpening=namedOpeningReply(context.moves,context.book,question);
    if(namedOpening)return namedOpening;
  }
  if(context.intent!=='proposal' && context.intent!=='attempt' && asksAboutSquare(question))return squareQuestionReply(context.moves,question);
  if(context.story && context.intent!=='proposal' && context.intent!=='attempt' && storyQuestion(question) && positionRequest(question,context.moves)?.intent!=='position')return [context.story.summary,context.story.turningPoint,...context.story.details].filter(Boolean).join('\n\n');
  if(context.intent==='position' || !context.intent && asksForPlan(question) && positionRequest(question,context.moves)?.intent==='position')return positionReply(context.moves,context.human,context.observation,question,context.learning);
  const opening=context.intent!=='proposal' && context.human && !['mistake','blunder','miss'].includes(annotateMove(context.assessment)?.kind ?? '') ? openingDiscussion(context.moves,context.human,context.book):null;
  if(opening && !challengesAssessment(question) && !challengesRecommendation(question) && !/\b(?:mistake|blunder|score|eval)\b/i.test(question)) {
    const relevant=usesOpeningDiscussion(opening,question);
    const answer=relevant && openingTopicReply(opening,question);if(answer)return answer;
  }

  if(context.intent==='attempt' && context.attemptContext)return attemptReply(context.attemptContext,question);
  const q = question.toLowerCase();
  const { assessment, grade, board, last, annotation } = evidence(context);
  if(context.intent==='proposal') {
    if(!last || !assessment)return 'Checking that move from the position you selected…';
    const facts=inspectTactic(assessment),first=facts?.steps[0];
    if(grade && !facts?.mate && first?.captured && facts?.consequences?.capture?.index===0)return `${last.san} would let the ${names[first.piece]} on ${first.from} capture ${context.human===assessment.mover ? 'your':`${side(assessment.mover)}’s`} ${names[first.captured]} on ${first.to}.`;
    if(grade)return facts ? tacticLead(facts,context.human) ?? '':'';
    return structuralCandidate(context.moves.slice(0,-1),last.lan,assessment.best) ?? candidateIdea(context.moves.slice(0,-1),last.lan) ?? `We can explore ${last.san} and check the replies from there.`;
  }
  if(last && (annotation?.kind==='great' || annotation?.kind==='brilliant') &&
    /\b(?:great|brilliant|strong|good|sacrifice)\b/i.test(question) && !asksForHint(question)) {
    return [`${last.san}${annotation.symbol} · ${annotation.label}. ${annotation.detail}`,
      annotation.kind==='great' && candidateIdea(context.moves.slice(0,-1),last.lan)].filter(Boolean).join(' ');
  }
  const factualQuestion=!asksForHint(question) && !asksForReason(question) && /\b(?:eval|evaluation|score|opening|theory|book|what piece moved)\b/i.test(question);
  const recommendation=comparedCoachRecommendation(question);
  if(recommendation && !asksForHint(question) && grade && assessment) {
    const comparison=compareRecommendedMove(context.moves,assessment,recommendation);
    if(comparison)return comparison;
  }
  if(context.analyzingPosition && !context.offeredLine && !factualQuestion && !recommendation && !asksForBetterAlternative(question))return positionReply(context.moves,context.human,context.observation,question,context.learning);
  if(context.offeredLine && challengesRecommendation(question)) {
    if(!assessment)return 'That conflicts with the continuation I showed. I need to recheck it before recommending it again.';
    const best=assessment.best.lines[0],replacement=best.move ? replay(context.moves.slice(0,-1)).move(best.move).san:null;
    if(grade)return `You’re right. I included ${last!.san} in the continuation I showed, and the fresh analysis calls it a ${grade.label.toLowerCase()}. I withdraw that recommendation. ${replacement ? `${Math.ceil(context.moves.length/2)}${last!.color==='w' ? '.':'...'}${replacement} is the better move here (${formatScore(best.score)} versus ${formatScore(assessment.played.score)}).`:''}`;
    return `I’ve rechecked ${last!.san}. This comparison does not confirm an error, but calling the entire old continuation “stronger” overstated what had been checked. ${replacement ? `The current first choice here is ${replacement}.`:''}`;
  }
  if(challengesAssessment(question))return discussAssessment(context,question);
  if(grade && asksForConsequence(question,context.human,assessment?.mover)) {
    const explanation=errorExplanation(context.moves,assessment,context.human,context.checkedFacts);
    return context.explainMore && explanation?.details ? explanation.details : explanation?.summary ?? `I haven’t found a clear chess explanation for ${last!.san} yet.`;
  }
  if (asksForSolution(question)) {
    if (!assessment) return 'Give me a moment to check the move before we look at a continuation.';
    const explanation=errorExplanation(context.moves,assessment,context.human,context.checkedFacts);
    if(explanation?.alternative)return explanation.alternative;
    const best = assessment.best.lines[0];
    const line = legalLine(assessment.beforeFen, best?.pv ?? [],1);
    if(asksForBetterAlternative(question)) {
      if(!line || !best?.move || best.move!==best.pv[0] || best.depth!==assessment.best.depth || assessment.best.fen!==assessment.beforeFen)
        return `I couldn’t verify an alternative to ${moveLabel(context.moves)}.`;
      if(best.move===assessment.move)return `${moveLabel(context.moves)} was the strongest move I found in that position.`;
      const before=context.moves.slice(0,-1);
      const alternative=moveLabel([...before,line]);
      const idea=candidateIdea(before,best.move);
      return `I’d play ${alternative} instead of ${last!.san}.${idea ? ` It ${idea.slice(line.length+1)}`:''}`;
    }
    const after=replay(context.moves);let mate='';
    try {const reply=after.move(assessment.played.pv[1]);if(after.isCheckmate())mate=` After the played move, ${reply.san} is checkmate.`;}catch { /* No verified mate reply. */ }
    return `Before this move, the first choice was ${line || 'not available'}.${mate} Show me checks the continuation before recommending its moves.`;
  }
  if (/\b(opening|theory|book|main line|mainline)\b/.test(q)) {
    if (!context.moves.length) return 'No opening has been established yet. The opening name will become more specific as moves are played.';
    const opening = openingContext(context.moves, context.book);
    const explanation = openingExplanation(context);
    return `${explanation}${opening?.departure && opening.alternatives.length ? `\n\nFrom the position before that move, one recorded alternative is ${opening.alternatives[0]}.` : ''}`;
  }
  if (/\b(eval|evaluation|score|winning|advantage)\b/.test(q)) {
    const observation = context.observation;
    if (!observation || observation.key !== analysisKey(context.moves) || observation.fen !== board.fen() || !observation.lines[0]) return 'I don’t have an evaluation for this position yet. Give me a moment to check it.';
    return `The engine evaluation is ${formatScore(observation.lines[0].score)} for this position, from White’s perspective.${/\b(positive|negative|sign|what.*mean)\b/.test(q) ? ' Positive favors White; negative favors Black.':''}`;
  }
  if(asksForReason(question) && !assessment)return `I’m still checking ${context.moves.at(-1) ?? 'this position'} before explaining it.`;
  if(grade && asksForReason(question))return asksForHint(question) ? hint(context):reason(context) || `I haven’t found a clear chess explanation for ${last!.san} yet.`;
  if(context.analyzingPosition && asksForReason(question))return last && candidateIdea(context.moves.slice(0,-1),last.lan) || positionReply(context.moves,context.human,context.observation);
  if (/\b(material|captur|piece|develop|castle|check)\w*\b/.test(q)) return describeMove(context);
  if (/\b(why|mistake|miss|blunder|inaccuracy|hint|good|brilliant|strong|threat)\b/.test(q)) return grade ? asksForHint(question) ? hint(context):reason(context) : last && candidateIdea(context.moves.slice(0,-1),last.lan) || positionReply(context.moves,context.human,context.observation,question,context.learning);
  return 'I don’t have enough evidence to answer that from this position. Which move or idea would you like to look at?';
}
