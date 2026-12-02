import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import type {MoveAssessment} from '../src/analysis';
import {inspectTactic,tacticLead,tacticHint,tacticSummary,tacticExplanation,tacticStepText} from '../src/tacticalEvidence';
import {mirrorFen,mirrorUci} from './helpers/mirrorChess';

// Independent reduced geometry with artificial scores; no personal game.
const fen='3qk3/3pp3/2n2n2/2p5/3PP3/2N2N2/P7/3QK3 b - - 0 8';
function fixture(reverse=false,intermediate=false):MoveAssessment {
  const board=new Chess(fen),played=board.move('Nxd4'),line=intermediate?['e5','Nxf3+','Qxf3','Ng8']:['e5','Ng8','Nxd4','cxd4','Qxd4'];
  const pv=[played.lan,...line.map(san=>board.move(san).lan)],position=reverse?mirrorFen(fen):fen,flip=(uci:string)=>reverse?mirrorUci(uci):uci,after=new Chess(position);after.move(flip(played.lan));
  return {key:'synthetic',beforeFen:position,afterFen:after.fen(),mover:reverse?'w':'b',move:flip(played.lan),
    best:{key:'synthetic root',fen:position,depth:20,terminal:false,lines:[{depth:20,move:flip('c5d4'),pv:[flip('c5d4')],score:{kind:'cp',value:0}}]},
    played:{depth:20,move:flip(played.lan),pv:pv.map(flip),score:{kind:'cp',value:reverse?-250:250}}};
}

test('a central advance explains lost development time and the pawn-recapture counter-threat',()=>{
  const facts=inspectTactic(fixture())!,tempo=facts.consequences?.centralTempo;
  assert.ok(tempo);assert.equal(tempo.pawn,'e5');assert.equal(tempo.knight,'f6');assert.equal(tempo.retreat,'g8');
  assert.deepEqual(tempo.alternative,{move:'cxd4',pawn:'d4',target:'c3',capture:'dxc3'});
  assert.deepEqual(tempo.recovery,{start:2,end:4,queen:'d4',equalMaterial:true});
  assert.match(tacticLead(facts,'w')!,/central space.*development time.*knight on f6.*home rank/);
  assert.doesNotMatch(tacticHint(facts,'w'),/e5|Ng8|Nxd4.*cxd4|Qxd4/);
  assert.match(tacticSummary(facts,'w'),/e5 gains central space.*f6.*Ng8.*material is equal again.*queen on d4.*cxd4.*knight on c3/);
  const detail=tacticExplanation(facts,'w',{includeLine:false});assert.match(detail,/e5 still controls f6.*development time/);assert.match(detail,/does not win a knight outright/);assert.match(detail,/dxc3.*knight on c3.*counter-threat/);
  assert.match(tacticStepText(facts,1,'w'),/knight is back on its home rank/);assert.match(tacticStepText(facts,4,'w'),/Material is equal again/);
});

test('an intermediate checking exchange does not erase the other knight’s development loss',()=>{
  const facts=inspectTactic(fixture(false,true))!,tempo=facts.consequences?.centralTempo;
  assert.equal(tempo?.retreatIndex,3);assert.equal(tempo?.recovery,undefined);
  assert.match(tacticSummary(facts,'w'),/Ng8 puts it back on its home rank/);assert.doesNotMatch(tacticSummary(facts,'w'),/material is equal again/);
});

test('the same tempo/counterplay geometry works with colours reversed',()=>{
  const facts=inspectTactic(fixture(true))!,tempo=facts.consequences?.centralTempo;
  assert.equal(tempo?.pawn,'e4');assert.equal(tempo?.knight,'f3');assert.equal(tempo?.retreat,'g1');assert.equal(tempo?.alternative.target,'c6');
  assert.match(tacticLead(facts,'b')!,/lets you gain central space/);
});

test('unrelated alternatives and incomplete evidence cannot establish the causal comparison',()=>{
  const a=fixture();a.best.lines[0]={...a.best.lines[0],move:'e7e6',pv:['e7e6']};assert.equal(inspectTactic(a)?.consequences?.centralTempo,undefined);
  const shallow=fixture();shallow.played.depth=19;assert.equal(inspectTactic(shallow),null);
});
