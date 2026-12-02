import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import type {MoveAssessment} from '../src/analysis';
import {inspectTactic,tacticLead,tacticHint,tacticSummary,tacticExplanation,tacticStepText} from '../src/tacticalEvidence';
import {mirrorFen,mirrorUci} from './helpers/mirrorChess';

// Independent reduced position and artificial scores, not a saved learner game.
const root='2bqk3/3p1p2/4P3/8/8/8/P6P/2BQK3 b - - 0 8';
function fixture({reverse=false,fen=root,reply='Bxd7',best='fxe6'}={}):MoveAssessment {
  const board=new Chess(fen),move=board.move('f6'),path=[move.lan,board.move('exd7+').lan,board.move(reply).lan],better=new Chess(fen).move(best);
  const position=reverse?mirrorFen(fen):fen,flip=(uci:string)=>reverse?mirrorUci(uci):uci;
  const after=new Chess(position);after.move(flip(move.lan));
  return {key:'synthetic',beforeFen:position,afterFen:after.fen(),mover:reverse?'w':'b',move:flip(move.lan),
    best:{key:'synthetic root',fen:position,depth:20,terminal:false,lines:[{depth:20,move:flip(better.lan),pv:[flip(better.lan)],score:{kind:'cp',value:reverse?-100:100}}]},
    played:{depth:20,move:flip(move.lan),pv:path.map(flip),score:{kind:'cp',value:reverse?-350:350}}};
}

test('missing a pawn recovery can preserve an existing pawn advantage through an even trade',()=>{
  const facts=inspectTactic(fixture())!;
  assert.deepEqual(facts.consequences?.missedPawnRecovery,{pawn:'e6',recovery:'fxe6',from:'f7',capture:'exd7+',reply:'Bxd7',square:'d7',check:true,pawnLead:1});
  assert.equal(facts.consequences?.capture,undefined);assert.equal(facts.materialGain,0);
  assert.match(tacticLead(facts,'w')!,/f6 passes up recovering the pawn on e6.*exchange it with check.*keep the extra pawn/);
  assert.doesNotMatch(tacticHint(facts,'w'),/exd7|Bxd7|fxe6|score|evaluation/);
  assert.match(tacticSummary(facts,'w'),/exd7\+ Bxd7.*each side gives up one pawn.*existing extra pawn remains/);
  assert.match(tacticSummary(facts,'w'),/fxe6 would instead remove the advanced pawn/);
  assert.match(tacticStepText(facts,1,'w'),/You keep the existing extra pawn.*not won another pawn/);
  const details=tacticExplanation(facts,'w',{includeLine:false});assert.match(details,/exd7\+ gives check/);assert.match(details,/Other replies/);assert.doesNotMatch(details,/passes up|each side gives up/);
});

test('missed recovery geometry and learner perspective also work for White errors',()=>{
  const facts=inspectTactic(fixture({reverse:true}))!,idea=facts.consequences?.missedPawnRecovery;
  assert.equal(idea?.pawn,'e3');assert.equal(idea?.recovery,'fxe3');assert.equal(idea?.capture,'exd2+');
  assert.match(tacticSummary(facts,'b'),/f3 passes up recovering the pawn on e3.*letting you.*exd2\+ Bxd2/);
});

test('the same explanation accepts different legal recovery pieces and check responses',()=>{
  assert.equal(inspectTactic(fixture({best:'dxe6'}))?.consequences?.missedPawnRecovery?.from,'d7');
  assert.equal(inspectTactic(fixture({reply:'Qxd7'}))?.consequences?.missedPawnRecovery?.reply,'Qxd7');
});

test('no pawn lead, a non-exchange reply and incomplete evidence cannot invent a retained advantage',()=>{
  assert.equal(inspectTactic(fixture({fen:root.replace('P6P','P7')}))?.consequences?.missedPawnRecovery,undefined);
  assert.equal(inspectTactic(fixture({reply:'Kf7'}))?.consequences?.missedPawnRecovery,undefined);
  const incomplete=fixture();incomplete.played.depth=19;assert.equal(inspectTactic(incomplete),null);
});

test('fixture reflection preserves metadata, canonical rights and promotions and round-trips',()=>{
  const fen='r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 9 20';
  assert.equal(mirrorFen(fen),fen.replace(' w ',' b '));assert.equal(mirrorFen(mirrorFen(fen)),fen);
  assert.equal(mirrorFen('8/8/8/8/8/8/8/8 w Kq e3 0 1'),'8/8/8/8/8/8/8/8 b Qk e6 0 1');
  assert.equal(mirrorUci('a7a8q'),'a2a1q');assert.equal(mirrorUci(mirrorUci('f7e6')),'f7e6');
});

test('malformed fixture metadata and UCI are rejected before chess.js replay',()=>{
  for(const fen of [root.replace(' b ',' x '),root.replace(' - - ',' KK - '),root.replace(' - - ',' - z9 '),root.replace('P6P','P5P'),'bad'])assert.throws(()=>mirrorFen(fen));
  for(const uci of ['z2a3','a9a8','a2a2','a7a8k','e2e4extra'])assert.throws(()=>mirrorUci(uci));
});
