import type { Square } from 'chess.js';
import { replay } from './game';
import { inspectTactic } from './tacticalEvidence';
import type { Exploration } from './exploration';
import {lessonEvidence} from './lessonEvidence';
export function guideHighlights(branch:Exploration|null):{arrows:{from:Square;to:Square}[];squares:Square[]} {
  const empty={arrows:[],squares:[]};
  if(!branch?.guideActive)return empty;
  const board=replay(branch.moves.slice(0,branch.cursor));
  const nextSan=branch.moves[branch.cursor];
  const next=nextSan && branch.teaching?.mode!=='hint' ? board.move(nextSan):undefined;
  const arrows=next ? [{from:next.from,to:next.to}]:[];
  const alternative=branch.variations?.find(line=>line.id===branch.activeVariation)?.role==='better';
  const root=branch.teaching && inspectTactic(branch.teaching.assessment);
  if(branch.variations?.find(line=>line.id===branch.activeVariation)?.role==='illustration' && root?.exchangeLesson) {
    const pin=root.exchangeLesson.pin;return {arrows,squares:[pin.square,pin.queen,pin.attacker]};
  }
  if(!branch.teaching || alternative || branch.teaching.mode==='alternative' && !branch.activeVariation)return {arrows,squares:[]};
  const facts=lessonEvidence(branch);if(!facts)return {arrows,squares:[]};
  const squares:Square[]=[];
  if(facts.exchangeLesson) {const pin=facts.exchangeLesson.pin;squares.push(pin.square,pin.queen,pin.attacker);}
  if(facts.chase) {squares.push(facts.chase.target);if(facts.chase.abandoned)squares.push(facts.chase.abandoned);}
  const pin=facts.pins.find(item=>item.square===facts.chase?.abandoned);if(pin)squares.push(pin.attacker,pin.square,pin.king);
  const capture=facts.steps.find(step=>step.color===facts.beneficiary && step.captured);
  if(!squares.length && capture)squares.push(capture.to);
  if(!squares.length && facts.mate) {
    const king=replay(branch.moves.slice(0,branch.cursor)).board().flat().find(piece=>piece?.type==='k' && piece.color===facts.mover);
    if(king)squares.push(king.square);
  }
  return {arrows,squares:[...new Set(squares)]};
}
