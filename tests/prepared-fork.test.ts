import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import type {MoveAssessment} from '../src/analysis';
import {inspectTactic,tacticLead,tacticHint,tacticSummary,tacticExplanation,tacticStepText} from '../src/tacticalEvidence';
import {mirrorFen,mirrorUci} from './helpers/mirrorChess';

// Reduced independent geometry with artificial scores, not a learner PGN.
function fixture(reverse=false,queenCapture=false):MoveAssessment {
  const fen='r1bqkb2/pp6/3P4/8/8/2N5/P7/4K3 b - - 0 7',board=new Chess(fen),move=board.move('b6');
  const path=[move.lan,...['Nb5','Bg7','Nc7+',...(queenCapture?['Qxc7','dxc7']:['Kf8','Nxa8','Bb7','Nc7'])].map(san=>board.move(san).lan)];
  const position=reverse?mirrorFen(fen):fen,flip=(uci:string)=>reverse?mirrorUci(uci):uci,after=new Chess(position);after.move(flip(move.lan));
  return {key:'synthetic',beforeFen:position,afterFen:after.fen(),mover:reverse?'w':'b',move:flip(move.lan),
    best:{key:'synthetic root',fen:position,depth:20,terminal:false,lines:[{depth:20,move:flip('a7a6'),pv:[flip('a7a6')],score:{kind:'cp',value:reverse?-100:100}}]},
    played:{depth:20,move:flip(move.lan),pv:path.map(flip),score:{kind:'cp',value:reverse?-800:800}}};
}

test('a quiet approach is linked to the checking fork and later capture by the same piece',()=>{
  const facts=inspectTactic(fixture())!,fork=facts.consequences?.checkingFork;
  assert.equal(fork?.target,'a8');assert.equal(fork?.attacker,'n');assert.equal(fork?.preparation?.checkIndex,2);assert.equal(fork?.preparation?.captureIndex,4);
  assert.equal(fork?.preparation?.king,'e8');
  assert.deepEqual(fork?.preparation?.prevention,{move:'7...a6',square:'b5',capture:'axb5'});
  assert.deepEqual(fork?.preparation?.support,{pawn:'d6',capture:'Qxc7',recapture:'dxc7'});
  assert.match(tacticLead(facts,'w')!,/b6 lets you prepare a knight fork.*king.*rook on a8/);
  assert.doesNotMatch(tacticHint(facts,'w'),/Nb5|Nc7|Nxa8|a6|score|evaluation/);
  assert.match(tacticSummary(facts,'w'),/8.Nb5.*9.Nc7\+.*king on e8.*rook on a8/);
  assert.match(tacticSummary(facts,'w'),/7...a6 instead controls b5.*axb5/);
  const detail=tacticExplanation(facts,'w',{includeLine:false});assert.match(detail,/pawn on d6.*Qxc7.*dxc7/);assert.doesNotMatch(detail,/b6 allows|8.Nb5/);assert.match(detail,/other replies/);
  assert.match(tacticStepText(facts,0,'w'),/prepares Nc7\+/);assert.match(tacticStepText(facts,2,'w'),/king on e8 and rook on a8.*pawn on d6 supports/);assert.match(tacticStepText(facts,4,'w'),/rook threatened by the checking fork/);
});

test('a prepared fork works for either colour without matching a SAN sequence or square constant',()=>{
  const facts=inspectTactic(fixture(true))!,fork=facts.consequences?.checkingFork;
  assert.equal(fork?.target,'a1');assert.equal(fork?.preparation?.king,'e1');assert.equal(fork?.preparation?.support?.pawn,'d3');
  assert.match(tacticSummary(facts,'b'),/Nb4.*Nc2\+.*king on e1.*rook on a1/);
  assert.match(tacticLead(facts,'b')!,/lets you prepare a knight fork/);
});

test('a discovered check is not misattributed to the knight that moves out of the checking line',()=>{
  const fen='4kb2/pq6/8/8/4N3/8/8/4R1K1 b - - 0 7',board=new Chess(fen),move=board.move('a6'),afterFen=board.fen(),pv=[move.lan,...['Nc5+','Kd8','Nxb7+'].map(san=>board.move(san).lan)];
  const assessment:MoveAssessment={key:'synthetic',beforeFen:fen,afterFen,mover:'b',move:move.lan,best:{key:'synthetic root',fen,depth:20,terminal:false,lines:[{depth:20,move:'f8e7',pv:['f8e7'],score:{kind:'cp',value:0}}]},played:{depth:20,move:move.lan,pv,score:{kind:'cp',value:800}}};
  const facts=inspectTactic(assessment)!;assert.equal(facts.consequences?.checkingFork,undefined);assert.doesNotMatch(tacticLead(facts,'w') ?? '',/knight.*check.*king/);
});

test('missing or stale tactical evidence cannot manufacture a prepared fork explanation',()=>{
  const a=fixture();a.played.depth=19;assert.equal(inspectTactic(a),null);
  const illegal=fixture();illegal.played.pv.push('h8h1');assert.equal(inspectTactic(illegal),null);
});


test('capturing the checking knight at the cost of a queen explains the same prepared fork honestly',()=>{
  const facts=inspectTactic(fixture(false,true))!,fork=facts.consequences?.checkingFork;
  assert.equal(fork?.target,'a8');assert.equal(fork?.piece,'r');assert.equal(fork?.preparation?.capturePiece,'q');
  assert.match(tacticSummary(facts,'w'),/fork of the king on e8 and the rook on a8/);
  assert.match(tacticSummary(facts,'w'),/Qxc7.*dxc7, taking the queen/);assert.doesNotMatch(tacticSummary(facts,'w'),/dxc7, taking the rook/);
  assert.match(tacticStepText(facts,4,'w'),/recaptures the queen after it took the checking knight/);
});
