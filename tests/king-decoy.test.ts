import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import type {MoveAssessment} from '../src/analysis';
import {inspectTactic,tacticExplanation,tacticHint,tacticLead,tacticSummary} from '../src/tacticalEvidence';

const beforeFen='r1bqkb1r/1p2pp1p/8/8/2B5/5N2/8/4K3 b - - 0 5';
function evidence(line:string[]) {
  const board=new Chess(beforeFen),move=board.move('b6'),afterFen=board.fen();
  const assessment:MoveAssessment={key:'synthetic',beforeFen,afterFen,mover:'b',move:move.lan,
    best:{key:'synthetic root',fen:beforeFen,depth:20,terminal:false,lines:[{depth:20,move:'e7e6',pv:['e7e6'],score:{kind:'cp',value:20}}]},
    played:{depth:20,move:move.lan,pv:[move.lan,...line.map(san=>board.move(san).lan)],score:{kind:'cp',value:600}}};
  return inspectTactic(assessment)!;
}

test('a checking sacrifice can draw out the king and give a knight time to win the queen',()=>{
  const sequence=['Bxf7+','Kxf7','Ng5+','Ke8','Ne6','Bb7','Nxd8','Rxd8'];
  const facts=evidence(sequence);
  assert.equal(facts.consequences?.kingDecoy?.capture.to,'d8');
  assert.match(tacticLead(facts,'w')!,/checking sacrifice.*If the king takes.*another check.*queen/);
  assert.match(tacticHint(facts,'w'),/bishop on c4.*pawn on f7/);
  assert.doesNotMatch(tacticLead(facts,'w')+tacticHint(facts,'w'),/Bxf7|Ng5|Ne6/);
  assert.match(tacticSummary(facts,'w'),/Bxf7\+.*If the king accepts with Kxf7.*Ng5\+.*Ne6.*queen on d8.*Nxd8/);
  assert.match(tacticExplanation(facts,'w',{includeLine:false}),/e6.*cuts off the bishop’s attack on f7/);
  assert.equal(evidence(sequence.slice(0,6)).consequences?.kingDecoy,undefined);
  assert.equal(evidence(['Bxf7+','Kxf7','Ne5+','Ke8']).consequences?.kingDecoy,undefined);
});
