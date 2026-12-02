import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {inspectTactic,tacticLead,tacticHint} from '../src/tacticalEvidence';
import {formatErrorComment} from '../src/errorComment';
import {coachComment} from '../src/coach';
import {replay} from '../src/game';
import type {MoveAssessment} from '../src/analysis';

function facts(fen:string,actual:string,line:string[],best:string) {
  const board=new Chess(fen),move=board.move(actual),afterFen=board.fen(),pv=[move.lan,...line.map(san=>board.move(san).lan)],better=new Chess(fen).move(best);
  const assessment:MoveAssessment={key:'synthetic',beforeFen:fen,afterFen,mover:move.color,move:move.lan,
    best:{key:'root',fen,depth:20,terminal:false,lines:[{depth:20,move:better.lan,pv:[better.lan],score:{kind:'cp',value:0}}]},
    played:{depth:20,move:move.lan,pv,score:{kind:'cp',value:move.color==='w' ? -350:350}}};
  return inspectTactic(assessment)!;
}

test('a one-line cause names the lost piece instead of the score and keeps the exact reply private',()=>{
  const evidence=facts('4k3/8/2n5/8/8/5N2/8/4K3 w - - 0 5','Ne5',['Nxe5','Kf2'],'Nd4');
  const reason=tacticLead(evidence,'w')!;
  assert.match(reason,/Ne5 leaves your knight on e5.*capture.*wins material/);
  assert.doesNotMatch(reason,/score|evaluation|Let’s|Nxe5/);
  assert.equal(reason.match(/[.!?](?:\s|$)/g)?.length,1);
  assert.match(formatErrorComment({label:'Blunder',symbol:'??'},reason)!,/^Blunder \(\?\?\)\. Ne5/);
});

test('checking forks explain the two threats instead of merely announcing a check',()=>{
  const evidence=facts('7k/8/8/8/4n3/8/P3K3/3Q4 w - - 0 5','a3',['Nc3+','Kf2','Nxd1+'],'Qd3');
  assert.deepEqual(evidence.consequences?.checkingFork,{attacker:'n',target:'d1',piece:'q'});
  assert.match(tacticLead(evidence,'w')!,/knight.*check your king.*queen on d1.*same time/);
  assert.doesNotMatch(tacticLead(evidence,'w')!,/Nc3|Nxd1|score/);
});

test('abandoning a defender names the piece left behind',()=>{
  const evidence=facts('5rk1/8/8/8/8/5B2/3N4/4K3 w - - 0 5','Nc4',['Rxf3','Kd2'],'Be2');
  assert.equal(evidence.consequences?.capture?.abandonedDefender,'d2');
  assert.match(tacticLead(evidence,'w')!,/Nc4 removes the defender of your bishop on f3/);
});

test('a missed recapture explains the newly protected pawn rather than generic development',()=>{
  // Independent synthetic variant, not the as-yet-unprovided Nb5 report.
  const before=['a3','a6','e4','c5','Nf3','d6','d4','Bg4','Nc3','cxd4'];
  const evidence=facts(replay(before).fen(),'Nb5',['e5','h3','Be6'],'Qxd4');
  assert.equal(evidence.consequences?.securedPawn?.square,'d4');
  assert.equal(evidence.consequences?.securedPawn?.defender,'e5');
  assert.match(tacticLead(evidence,'w')!,/Nb5 misses the chance to recover the pawn on d4.*protect it with another pawn.*keep the extra pawn/);
  assert.doesNotMatch(tacticLead(evidence,'w')!,/score|haven’t|don’t|explanation|Qxd4|e5/);
});

test('an even capture exchange cannot become a claimed material win',()=>{
  const evidence=facts('4k3/8/2n5/3p4/8/5N2/8/4K3 w - - 0 5','Ne5',['Nxe5','Kd2'],'Nd4');
  // Replace the legal continuation with an equal trade in a different legal position.
  const traded=facts('4k3/8/2n5/8/8/5N2/4Q3/4K3 w - - 0 5','Ne5',['Nxe5','Qxe5+'],'Nd4');
  assert.equal(traded.consequences?.capture,undefined);
  assert.equal(tacticLead(traded,'w'),null);
  assert.ok(evidence.consequences?.capture);
});

test('unsupported score-only grades never produce a completed automatic coaching comment',()=>{
  const moves=['e4'],beforeFen=replay([]).fen();
  const assessment:MoveAssessment={key:'e4',beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'e2e4',
    best:{key:'',fen:beforeFen,depth:20,terminal:false,lines:[{depth:20,move:'d2d4',pv:['d2d4'],score:{kind:'cp',value:0}}]},
    played:{depth:20,move:'e2e4',pv:['e2e4'],score:{kind:'cp',value:-350}}};
  const evidence=inspectTactic(assessment)!;
  assert.equal(tacticLead(evidence,'w'),null);assert.equal(tacticHint(evidence,'w'),'');
  assert.equal(coachComment({moves,assessment,book:null,human:'w'},'light'),null);
  assert.equal(coachComment({moves,assessment,book:null,human:'w'},'heavy'),null);
  assert.equal(formatErrorComment({label:'Blunder',symbol:'??'},'   '),null);
});
