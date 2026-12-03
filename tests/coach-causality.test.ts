import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {inspectTactic,tacticHint,tacticSummary,tacticExplanation,tacticStepText} from '../src/tacticalEvidence';
import {groupVariation,formatPairs} from '../src/movePairs';
import {arrowShape,squareCenter} from '../src/TacticOverlay';
import {needsBlunderConfirmation,type MoveAssessment} from '../src/analysis';
import {StockfishAnalysis} from '../src/stockfish';
import {replay} from '../src/game';

function counterattack():MoveAssessment {
  // Synthetic motif: unrelated pieces/material differ from the learner's private game.
  const beforeFen='r1bqk2r/pp2bppp/2np4/8/2B1N1n1/2NQB3/PPP2PPP/2KR3R w kq - 0 12';
  const board=new Chess(beforeFen),move=board.move('f3'),afterFen=board.fen();
  const pv=[move.lan];for(const san of ['b5','Bb3','Nce5','Qd2','Nxe3','Qxe3','Nc4','Bxc4','bxc4'])pv.push(board.move(san).lan);
  return {key:'synthetic',beforeFen,afterFen,mover:'w',move:move.lan,
    best:{key:'synthetic root',fen:beforeFen,depth:20,terminal:false,lines:[{move:'e3g5',pv:['e3g5','e7g5','e4g5'],depth:20,score:{kind:'cp',value:15}}]},
    played:{move:move.lan,pv,depth:20,score:{kind:'cp',value:-110}}};
}

test('quiet attacks on another piece explain the tempo sequence; an even exchange is not a won bishop',()=>{
  const facts=inspectTactic(counterattack())!;
  assert.equal(facts.chase,undefined);
  assert.equal(facts.materialGain,0);
  assert.deepEqual(facts.attacks?.[0].targets,[{square:'c4',piece:'b'}]);
  assert.ok(facts.attacks?.some(item=>item.targets.some(target=>target.square==='d3' && target.piece==='q')));
  const hint=tacticHint(facts,'w');
  assert.match(hint,/bishop on c4.*pawn.*queen on d3/);
  assert.doesNotMatch(hint,/Before choosing|attackers and defenders|tactical target.*e3|b5|Ne5|Nxe3/);
  const explanation=tacticExplanation(facts,'w');
  assert.match(explanation,/b5 attacks your bishop on c4/);
  assert.match(explanation,/Nce5 attacks your queen on d3/);
  assert.match(explanation,/exchanges a bishop for a knight.*material balance unchanged/);
  assert.match(explanation,/Nc4 attacks your queen on e3/);
  assert.doesNotMatch(explanation,/Nc4 forks|Nc4 attacks your bishop/);
  assert.match(explanation,/bxc4 then recaptures the bishop/);
  assert.ok(explanation.indexOf('exchanges a bishop for a knight')<explanation.indexOf('Nc4 attacks'),'the even trade is explained before the later queen attack');
  assert.match(explanation,/stronger alternative was 12.Bg5/);
  assert.match(explanation,/comparison line 12.Bg5 Bxg5\+ 13.Nxg5.*bishop from e7/);
  assert.doesNotMatch(explanation,/haven’t established|gained|free bishop/);
  assert.match(tacticStepText(facts,2,'w'),/attacks your queen on d3/);
  assert.match(tacticStepText(facts,5,'w'),/even exchange/);
});

test('a blocked sliding defense explains why an immediate capture wins a piece',()=>{
  const beforeFen='6k1/8/n7/8/1N6/8/8/1RB4K w - - 0 1';
  function evidence(san:string,recapture?:string) {
    const board=new Chess(beforeFen),move=board.move(san),afterFen=board.fen();
    const pv=[move.lan,board.move('Nxb4').lan];
    if(recapture)pv.push(board.move(recapture).lan);
    return inspectTactic({key:'synthetic',beforeFen,afterFen,mover:'w',move:move.lan,
      best:{key:'synthetic root',fen:beforeFen,depth:20,terminal:false,lines:[{move:'c1g5',pv:['c1g5'],depth:20,score:{kind:'cp',value:0}}]},
      played:{move:move.lan,pv,depth:20,score:{kind:'cp',value:-400}}})!;
  }
  const blocked=evidence('Bb2');
  assert.deepEqual(blocked.consequences?.capture?.blockedDefender,{square:'b1',piece:'r'});
  assert.match(tacticSummary(blocked,'w'),/Bb2 cuts off your rook on b1 from the knight on b4.*1\.\.\.Nxb4/);
  assert.doesNotMatch(tacticHint(blocked,'w'),/Nxb4/);
  assert.equal(evidence('Bg5','Rxb4').consequences?.capture?.blockedDefender,undefined);
});

test('variation pairs keep a leading Black reply and compact White/Black pairs with original ply targets',()=>{
  const moves=['e4','e5','Nf3','Nc6','Bb5'];
  assert.deepEqual(groupVariation(moves,1),[
    {number:1,black:{san:'e5',ply:2}},
    {number:2,white:{san:'Nf3',ply:3},black:{san:'Nc6',ply:4}},
    {number:3,white:{san:'Bb5',ply:5}},
  ]);
  assert.equal(formatPairs(groupVariation(moves,1)),'1...e5 2.Nf3 Nc6 3.Bb5');
  assert.deepEqual(groupVariation(moves,moves.length),[]);
  assert.equal(formatPairs(groupVariation(moves,-5)),'1.e4 e5 2.Nf3 Nc6 3.Bb5');
});

test('arrow shaft stops at triangle base, never through the point, for every knight direction',()=>{
  for(const orientation of ['w','b'] as const)for(const to of ['c3','c5','d2','d6','f2','f6','g3','g5'] as const) {
    const shape=arrowShape(squareCenter('e4',orientation),squareCenter(to,orientation),true);
    const coords=[...shape.path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(item=>[Number(item[1]),Number(item[2])]);
    const head=shape.head.split(' ').map(point=>point.split(',').map(Number));
    const base=coords.at(-1)!;
    assert.deepEqual(base,[(head[1][0]+head[2][0])/2,(head[1][1]+head[2][1])/2]);
    assert.equal(Math.hypot(head[0][0]-base[0],head[0][1]-base[1]),4);
    assert.equal(Math.hypot(head[1][0]-head[2][0],head[1][1]-head[2][1]),4);
  }
});

test('borderline cp blunders receive a matching depth-20 confirmation before publication',async()=>{
  const OriginalWorker=globalThis.Worker;
  globalThis.Worker=class {postMessage(){}terminate(){}} as unknown as typeof Worker;
  const calls:{depth:number;time:number;restricted?:string}[]=[];
  try {
    const engine=new StockfishAnalysis();
    engine.analyze=async(moves,restricted,depth=16,time=4000)=>{
      calls.push({depth,time,restricted});
      const board=replay(moves),move=restricted ?? 'd2d4';
      return {key:moves.join(' '),fen:board.fen(),depth,terminal:false,lines:[{depth,move,pv:[move],score:{kind:'cp',value:restricted ? depth===20 ? -100:-180:0}}]};
    };
    const result=await engine.assess([],'e4');
    assert.equal(result.best.depth,20);assert.equal(result.played.depth,20);
    assert.equal(needsBlunderConfirmation(result),false);
    assert.deepEqual(calls.map(call=>call.depth),[16,16,20,20]);
    assert.equal(calls[2].time,12000);
    engine.dispose();
    await new Promise(resolve=>setTimeout(resolve,0));
  } finally {globalThis.Worker=OriginalWorker;}
});
