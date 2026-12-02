import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {inspectTactic,tacticLead,tacticHint,tacticSummary,tacticExplanation,tacticStepText} from '../src/tacticalEvidence';
import type {MoveAssessment} from '../src/analysis';

// Independent reduced position, synthetic scores; not a saved learner game.
const fen='4kb2/3p4/5n2/4N3/4P3/8/3P4/4KB2 b - - 0 8';
function fixture(reverse=false,support='d4',bestLine=['d6','Nf3','Nxe4']):MoveAssessment {
  const flip=(lan:string)=>reverse?lan.replace(/[1-8]/g,rank=>String(9-Number(rank))):lan;
  const source=new Chess(fen),actual=source.move('Bd6'),played=[actual.lan,...[support,'Bxe5','dxe5'].slice(0,support==='d4'?3:1).map(san=>source.move(san).lan)];
  const alternate=new Chess(fen),best=bestLine.map(san=>alternate.move(san).lan);
  const position=reverse ? fen.split(' ')[0].split('/').reverse().map(rank=>[...rank].map(ch=>/[a-z]/.test(ch)?ch.toUpperCase():/[A-Z]/.test(ch)?ch.toLowerCase():ch).join('')).join('/')+' w - - 0 8':fen;
  const after=new Chess(position);after.move(flip(actual.lan));
  return {key:'synthetic',beforeFen:position,afterFen:after.fen(),mover:reverse?'w':'b',move:flip(actual.lan),
    best:{key:'synthetic root',fen:position,depth:20,terminal:false,lines:[{depth:20,move:flip(best[0]),pv:best.map(flip),score:{kind:'cp',value:0}}]},
    played:{depth:20,move:flip(actual.lan),pv:played.map(flip),score:{kind:'cp',value:reverse?-350:350}}};
}

test('a blocked pawn challenge explains why reinforcing a knight beats a bishop attack',()=>{
  const facts=inspectTactic(fixture())!,idea=facts.consequences?.blockedKnightChallenge;
  assert.deepEqual(idea,{knight:'e5',support:'d4',supportMove:'d4',pawn:'d7',challenge:'d6',exchange:['Bxe5','dxe5'],recovery:{line:['d6','Nf3','Nxe4'],square:'e4'}});
  assert.match(tacticLead(facts,'w')!,/Bd6 blocks the computer’s d-pawn.*reinforce the knight on e5.*central pawn/);
  assert.doesNotMatch(tacticHint(facts,'w'),/d4|Nxe4|score|evaluation/);
  assert.match(tacticSummary(facts,'w'),/d4.*pawn support.*central space/);
  assert.match(tacticSummary(facts,'w'),/d6 Nf3 Nxe4.*recovers the pawn on e4/);
  assert.match(tacticExplanation(facts,'w'),/Bxe5 dxe5.*exchange the bishop.*supported knight/);
  assert.doesNotMatch(tacticExplanation(facts,'w'),/free piece|wins material|forced win/);
  assert.doesNotMatch(tacticExplanation(facts,'w',{includeLine:false}),/blocks the computer|d4 gives the knight/);
  assert.match(tacticStepText(facts,0,'w'),/pawn on d4.*supports the knight on e5/);
});

test('the same geometry works for White and coaches the Black learner',()=>{
  const facts=inspectTactic(fixture(true))!,idea=facts.consequences?.blockedKnightChallenge;
  assert.equal(idea?.knight,'e4');assert.equal(idea?.support,'d5');assert.equal(idea?.pawn,'d2');
  assert.match(tacticLead(facts,'b')!,/Bd3 blocks the computer’s d-pawn.*knight on e4/);
  assert.match(tacticSummary(facts,'b'),/d5.*d3 Nf6 Nxe5/);
});

test('quiet pawn moves and unrelated alternatives cannot manufacture this cause',()=>{
  assert.equal(inspectTactic(fixture(false,'d3'))?.consequences?.blockedKnightChallenge,undefined);
  assert.equal(inspectTactic(fixture(false,'d4',['d5']))?.consequences?.blockedKnightChallenge,undefined);
  const mismatch=fixture();mismatch.played.depth=19;assert.equal(inspectTactic(mismatch),null);
});


test('a pinned pawn is not called usable protection just because it attacks the knight square',()=>{
  const beforeFen='4kb2/3p4/5n2/3rN3/4P3/8/3P4/3K1B2 b - - 0 8',board=new Chess(beforeFen),move=board.move('Bd6'),afterFen=board.fen(),reply=board.move('d4');
  const assessment=fixture();Object.assign(assessment,{beforeFen,afterFen});assessment.best={...assessment.best,fen:beforeFen};assessment.played={...assessment.played,pv:[move.lan,reply.lan]};
  assert.ok(board.attackers('e5','w').includes('d4'),'geometric support alone would be misleading');
  board.move('Bxe5');assert.ok(!board.moves().includes('dxe5'),'the pawn cannot expose its own king');
  assert.equal(inspectTactic(assessment)?.consequences?.blockedKnightChallenge,undefined);
});
