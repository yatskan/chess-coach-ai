import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {analysisKey,type Observation} from '../src/analysis';
import {replay} from '../src/game';
import {resolveCoachTarget} from '../src/coachTarget';
import {positionRequest,positionReply,candidateIdea} from '../src/positionCoach';
import {coachReply,describeMove} from '../src/coach';
import {coachDemonstration} from '../src/coachDemonstration';
import {asksForPlan} from '../src/positionIntent';
import {revealedAttack,coordinatedPlan,materialPositionText,kingPawnBlockade,captureQueenTrade,checkedKingAttack} from '../src/positionPlan';
import {materialPlanText} from '../src/materialPlanText';
import {mirrorFen,mirrorUci} from './helpers/mirrorChess';

// Independent legal setup with quiet moves and synthetic scores; no learner PGN.
const moves=['a3','a6','e4','e5','Nf3','Nf6','Be2','Ng4','O-O','h5','h3','h4'];
function observation(path:readonly string[]=moves,uci='f3e1'):Observation {
  return {key:analysisKey(path),fen:replay(path).fen(),depth:20,terminal:false,lines:[{depth:20,move:uci,pv:[uci],score:{kind:'cp',value:800}}]};
}

test('singular/plural and named-side planning questions use the selected board instead of a previous question',()=>{
  const previous=moves.slice(0,2);
  for(const question of ["what should white's plan be at this point?",'What are our plans now?','What strategy should Black use here?','What should I focus on now?','How can I improve my pieces?']) {
    assert.deepEqual(positionRequest(question,moves)?.moves,moves,question);
    assert.deepEqual(resolveCoachTarget(question,moves,'w',moves.length,previous).moves,moves,question);
  }
  assert.equal(asksForPlan('What was the plan in the Scandinavian opening?'),false);
  assert.equal(positionRequest('What is the plan in this opening?',moves),undefined);
  assert.deepEqual(resolveCoachTarget('what should our plan be here?',moves,'w',6,previous).moves,moves.slice(0,6));
});

test('explicit historical references and genuine why follow-ups retain their own target',()=>{
  const previous=moves.slice(0,2);
  assert.deepEqual(resolveCoachTarget('why?',moves,'w',moves.length,previous).moves,previous);
  assert.deepEqual(resolveCoachTarget('tell me more about that move',moves,'w',moves.length,previous).moves,previous);
  assert.equal(positionRequest('Can you explain that?',moves),undefined);
  assert.deepEqual(resolveCoachTarget('Can you explain that?',moves,'w',moves.length,previous).moves,previous);
  assert.deepEqual(resolveCoachTarget('why was 1...a6 played?',moves,'w',moves.length,previous).moves,previous);
  assert.deepEqual(resolveCoachTarget('what do you recommend next?',moves,'w',moves.length,previous).moves,moves);
});

test('a quiet reroute legally uncovers an attack by another piece and works for both colours',()=>{
  const before=replay(moves),fact=revealedAttack(before,'f3e1');
  assert.deepEqual(fact,{square:'e2',piece:'b',target:'g4',targetPiece:'n',blockerSquare:'f3',blockerPiece:'n'});
  const reversed=revealedAttack(new Chess(mirrorFen(before.fen())),mirrorUci('f3e1'));
  assert.equal(reversed?.square,'e7');assert.equal(reversed?.target,'g5');assert.equal(reversed?.blockerSquare,'f6');
  assert.match(candidateIdea(moves,'f3e1')!,/Ne1 clears f3.*bishop on e2.*knight on g4/);
});

test('a plan question receives the coordinated idea without candidate SAN, destination or scores',()=>{
  const q="what should white's plan be at this point?",obs=observation();
  assert.equal(positionRequest(q,moves)?.intent,'position');
  const context={moves,book:null,human:'w' as const,observation:obs};
  const reply=coachReply(context,q);assert.match(reply,/knight on f3 blocks the bishop on e2.*knight on g4/);
  assert.match(reply,/pawn on h3 holds up Black’s pawn on h4/);assert.match(reply,/reroute the knight/);
  assert.doesNotMatch(reply,/Ne1|e1|\+8|only answer those topics|Show White/);
  assert.equal(coachDemonstration({...context,intent:'position'},q,reply),null);
  assert.match(positionReply(moves,'w',obs,'show candidate moves'),/Ne1 clears f3/);
});

test('stale, shallow, illegal or much weaker candidate evidence cannot select a coordinated plan',()=>{
  const obs=observation();assert.equal(coordinatedPlan(moves,{...obs,key:'stale'}),undefined);
  assert.equal(coordinatedPlan(moves,{...obs,depth:15}),undefined);
  assert.equal(coordinatedPlan(moves,{...obs,lines:[{...obs.lines[0],pv:['f3e1','a1a8']}]}),undefined);
  const ordinary={...obs.lines[0],move:'a3a4',pv:['a3a4'],score:{kind:'cp' as const,value:0}};
  assert.equal(coordinatedPlan(moves,{...obs,lines:[ordinary,{...obs.lines[0],score:{kind:'cp',value:-250}}]}),undefined);
});

test('material and pawn-cover facts are taken from the actual board without claiming a passed pawn',()=>{
  const board=new Chess('5k1r/pbNp4/1p6/8/6np/5N1P/4BPP1/R4RK1 w - - 0 20');
  assert.equal(materialPositionText(board,'w'),'You have extra material: a rook and a knight for a pawn.');
  assert.match(kingPawnBlockade(board,'w'),/Your pawn on h3 holds up Black’s pawn on h4/);
  const reverse=new Chess(mirrorFen(board.fen()));assert.equal(materialPositionText(reverse,'b'),'You have extra material: a rook and a knight for a pawn.');
  assert.match(kingPawnBlockade(reverse,'b'),/pawn on h6 holds up White’s pawn on h5/);
});

test('plans for a castled king name the actual pawn pressure and the cost of an unsupported advance',()=>{
  const path=['Nf3','d5','e4','Nc6','exd5','Qxd5','h3','h5','Be2','Bg4','O-O','Nf6','Nh2','Bxe2','Qxe2','g5'];
  const question='At this point, what are some good plans for White?';
  const plan=positionReply(path,'w',undefined,question);
  assert.match(plan,/Watch for …g4.*pawn on h3.*castled king on g1/);
  assert.match(plan,/free the bishop on c1.*straight to d4.*knight on c6.*attack the queen on e2/);
  assert.doesNotMatch(plan,/get your king safe|\bc3\b/);
  assert.doesNotMatch(positionReply(path.slice(0,-1),'w',undefined,question),/Watch for …g4/);
});

test('material display joins descriptions without mutating them and handles a neutral subject',()=>{
  const extra=Object.freeze(['a rook','a knight','two pawns']),given=Object.freeze(['a bishop']);
  assert.equal(materialPlanText('White',extra,given),'White has extra material: a rook, a knight, and two pawns for a bishop.');
  assert.equal(materialPlanText('You',[],given),'');assert.deepEqual(extra,['a rook','a knight','two pawns']);
});


test('a terminal position does not turn a material lead into a planning recommendation',()=>{
  const path=['a4','h5','a5','Rh6','a6','Rxa6','Rxa6','e5','f3','d6','g4','Qh4#'];
  assert.equal(replay(path).isCheckmate(),true);assert.match(materialPositionText(path,'w'),/extra material/);
  const reply=positionReply(path,'w',undefined,'what should my plan be here?');
  assert.match(reply,/Black has won by checkmate/);assert.doesNotMatch(reply,/extra material|reroute|pawn cover|How could/);
});

test('planning prioritizes an exposed king with verified checks without spoiling the move',()=>{
  const path=['e4','e5','Nf3','Nc6','Bc4','Nf6','Ng5','d5','exd5','Nxd5','Nxf7','Kxf7','Qf3+','Ke6'];
  const source=observation(path,'c4d5');
  const reply=positionReply(path,'w',source,'What are some good plans for White?');
  assert.match(reply,/king is exposed on e6.*starts with a check/);
  assert.doesNotMatch(reply,/Bxd5|\+8/);
  assert.equal(checkedKingAttack(path,{...source,key:'stale'}),undefined);
});

test('a capture through a relative queen pin can allow a verified queen trade',()=>{
  const board=new Chess('3qk3/8/8/4n3/3P4/8/8/3QK3 w - - 0 1');
  const trade=captureQueenTrade(board,'d4e5');
  assert.deepEqual([trade?.move.san,trade?.reply.san,trade?.recapture.san],['dxe5','Qxd1+','Kxd1']);
  assert.equal(board.history().length,0);
});

test('a piece occupying a central square is not narrated as losing an attack on its destination',()=>{
  const path=['e4','e5','Nf3','Nc6','Bb5','Nf6','O-O','Nxe4'];
  const description=describeMove({moves:path,book:null,human:'w'});
  assert.match(description,/Nxe4.*captured a pawn/);
  assert.doesNotMatch(description,/no longer attacks e4/);
});
