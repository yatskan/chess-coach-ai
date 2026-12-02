import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import type { MoveAssessment } from '../src/analysis';
import { inspectTactic,tacticExplanation,tacticHint,tacticStepText } from '../src/tacticalEvidence';
import { coachReply } from '../src/coach';
import { coachDemonstration } from '../src/coachDemonstration';
import { createGame,replay } from '../src/game';
import { explore } from '../src/exploration';
import { guideHighlights } from '../src/guideHighlights';
import { guideNarration } from '../src/guideNarration';
import { squareCenter } from '../src/TacticOverlay';

// Synthetic position and scores: tests the motif, not an asserted engine rating.
function chase():MoveAssessment {
  const beforeFen='rnbqkb1r/1pp2ppp/p4n2/3P4/4p3/2N2N2/PPPPQPPP/R1B1KB1R b KQkq - 0 5';
  const board=new Chess(beforeFen);board.move('Bf5');
  return {key:'synthetic',beforeFen,afterFen:board.fen(),mover:'b',move:'c8f5',
    best:{key:'synthetic root',fen:beforeFen,terminal:false,depth:16,lines:[{depth:16,move:'f8e7',pv:['f8e7'],score:{kind:'cp',value:90}}]},
    played:{depth:16,move:'c8f5',pv:['c8f5','f3h4','f5d7','c3e4','f6e4','e2e4'],score:{kind:'cp',value:320}}};
}
function mateContext(human:'w'|'b') {
  const moves=['f3','e5','g4'],beforeFen=replay(moves.slice(0,-1)).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'g2g4',
    best:{key:'f3 e5',fen:beforeFen,terminal:false,depth:16,lines:[{depth:16,move:'e2e4',pv:['e2e4'],score:{kind:'cp',value:0}}]},
    played:{depth:16,move:'g2g4',pv:['g2g4','d8h4'],score:{kind:'mate',winner:'b',moves:1}}};
  return {moves,assessment,human,book:null};
}
test('quiet attack, lost defender, absolute pin and material are verified from the legal line',()=>{
  const facts=inspectTactic(chase())!;
  assert.deepEqual(facts.chase,{attacker:'h4',target:'f5',piece:'b',retreat:'d7',abandoned:'e4'});
  assert.equal(facts.materialGain,1);
  assert.deepEqual(facts.pins,[{square:'e4',piece:'p',king:'e8',attacker:'e2',attackerPiece:'q',color:'b'}]);
  const explanation=tacticExplanation(facts,'w');
  assert.match(explanation,/you play Nh4, attacking the computer’s bishop on f5/);
  assert.match(explanation,/no longer defends e4/);assert.match(explanation,/pawn on e4 is pinned/);
  assert.match(explanation,/6.Nh4 Bd7 7.Nxe4 Nxe4 8.Qxe4/);
  assert.match(explanation,/Other replies are possible/);assert.doesNotMatch(explanation,/your opponent/i);
  assert.match(tacticStepText(facts,1,'w'),/computer moves.*no longer defends e4/);
  assert.match(tacticStepText(facts,4,'w'),/You take the knight.*gained a pawn/);
  assert.doesNotMatch(tacticHint(facts,'w'),/Nh4|Nxe4|Qxe4/);
  assert.match(tacticHint(facts,'w'),/your knight/);
  assert.match(tacticExplanation(facts,'b'),/the computer play Nh4/);
  assert.match(tacticExplanation(facts),/White play Nh4/);
});
test('mismatched evidence and illegal continuations cannot manufacture a tactical reason',()=>{
  const assessment=chase();assessment.played.pv.push('a8a1');assert.equal(inspectTactic(assessment),null);
  const wrongDepth=chase();wrongDepth.played.depth=15;assert.equal(inspectTactic(wrongDepth),null);
  const wrongFen=chase();wrongFen.afterFen=wrongFen.beforeFen;assert.equal(inspectTactic(wrongFen),null);
});
test('an eventual material gain names the later capture rather than stopping at a harmless exchange',()=>{
  const assessment=chase();
  assessment.played.pv=['c8f5','f3h4','f5g6','h4g6','h7g6','d2d4','f8e7','e2b5','b8d7','b5b7'];
  const facts=inspectTactic(assessment)!;
  assert.equal(facts.materialGain,1);
  assert.match(tacticExplanation(facts,'w'),/through 10.Qxb7: you take the pawn on b7/);
});
test('own error remains a hint; an explicit reveal plays the consequence with correct actors and arrows',()=>{
  const context=mateContext('w');
  assert.equal(inspectTactic(context.assessment)!.chase,undefined,'a mating check is not a quiet chase of a pawn');
  assert.doesNotMatch(coachReply(context,'why?'),/Qh4/);
  const hint=coachDemonstration(context,'why?')!;
  let branch=explore(createGame('w',1200),hint,'hint',null);
  assert.deepEqual(guideHighlights(branch).arrows,[]);
  assert.match(guideNarration({...branch,cursor:3}),/computer a mating opportunity/);
  const revealed=coachDemonstration(context,'show why')!;
  assert.deepEqual(revealed.moves,['f3','e5','g4','Qh4#']);assert.equal(revealed.start,3);
  branch={...explore(createGame('w',1200),revealed,'revealed',null),guideActive:true};
  assert.deepEqual(guideHighlights(branch).arrows,[{from:'d8',to:'h4'}]);
  assert.deepEqual(guideHighlights(branch).squares,['e1']);
  assert.match(guideNarration({...branch,cursor:4}),/computer moves the queen.*checkmate/);
  const alternative=coachDemonstration(context,'show the line')!;
  assert.deepEqual(guideHighlights({...explore(createGame('w',1200),alternative,'alternative',null),guideActive:true}),{arrows:[{from:'e2',to:'e4'}],squares:[]});
  const opponent=mateContext('b');
  assert.match(coachReply(opponent,'why was the computer move a blunder?'),/lets you force mate.*Qh4#/);
  assert.doesNotMatch(coachReply(opponent,'why? just a hint'),/Qh4/);
  assert.equal(coachDemonstration({...context,assessment:undefined},'why?'),null);
});
test('board overlay coordinates follow either player orientation',()=>{
  assert.deepEqual(squareCenter('a8','w'),{x:6.25,y:6.25});
  assert.deepEqual(squareCenter('a1','w'),{x:6.25,y:93.75});
  assert.deepEqual(squareCenter('a1','b'),{x:93.75,y:6.25});
  assert.deepEqual(squareCenter('h8','b'),{x:6.25,y:93.75});
});
