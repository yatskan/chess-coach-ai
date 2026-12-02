import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {replay,createGame} from '../src/game';
import {analysisKey,type MoveAssessment} from '../src/analysis';
import {inspectTactic,tacticHint,tacticSummary,tacticExplanation} from '../src/tacticalEvidence';
import {inspectExchange} from '../src/exchangeLesson';
import {coachComment,coachReply} from '../src/coach';
import {coachDemonstration,openedDemonstration} from '../src/coachDemonstration';
import {explore,checkExploration,selectVariation} from '../src/exploration';
import {guideNarration,guideOverview} from '../src/guideNarration';
import {prepareContinuations} from '../src/continuations';
import {CoachGuide} from '../src/CoachGuide';

function example() {
  // Synthetic variant with a3/a6 inserted; not the learner's private PGN.
  const before=['a3','a6','e4','c5','Nf3','d6','d4','Bg4'],moves=[...before,'Nc3'];
  const board=replay(before),beforeFen=board.fen();
  const pv=(sans:string[])=>{const line=replay(before);return sans.map(san=>line.move(san).lan);};
  const bestPv=pv(['dxc5','Qa5+','Nc3','Qxc5','Be3','Qc8']);
  const playedPv=pv(['Nc3','cxd4','Qxd4','Nc6','Bb5','Bd7']);
  const assessment:MoveAssessment={key:analysisKey(moves),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'b1c3',
    best:{key:analysisKey(before),fen:beforeFen,depth:20,terminal:false,lines:[{depth:20,move:bestPv[0],pv:bestPv,score:{kind:'cp',value:205}}]},
    played:{depth:20,move:'b1c3',pv:playedPv,score:{kind:'cp',value:56}}};
  return {moves,assessment,book:null,human:'w' as const};
}

test('relative queen pin explains the recapture and compares who gains development time',()=>{
  const context=example(),facts=inspectTactic(context.assessment)!;
  const lesson=facts.exchangeLesson!;assert.ok(lesson);
  assert.deepEqual(lesson.pin,{square:'f3',piece:'n',queen:'d1',attacker:'g4',attackerPiece:'b'});
  assert.equal(lesson.unsafe.san,'Nxd4');assert.equal(lesson.punishment.san,'Bxd1');
  assert.equal(lesson.tempo.san,'Nc6');assert.equal(lesson.development?.san,'Be3');
  const hint=tacticHint(facts,'w');
  assert.match(hint,/knight on f3.*pinned to your queen on d1.*bishop on g4/);
  assert.doesNotMatch(hint,/cxd4|dxc5|Nxd4|verify the score|don’t.*explanation/);
  const summary=tacticSummary(facts,'w');
  assert.match(summary,/Nxd4.*expose your queen.*Bxd1/);
  assert.match(summary,/Nc6.*develop with an attack on the queen/);
  assert.match(summary,/dxc5.*computer’s queen.*Be3 develops with tempo/);
  assert.doesNotMatch(summary,/haven’t established|line to examine/);
  const detail=tacticExplanation(facts,'w',{includeLine:false});
  assert.match(detail,/pin is to the queen, not the king/);assert.match(detail,/Nxd4 is legal/);
  assert.doesNotMatch(detail,/One (checked continuation|engine line)|6.Bb5 Bd7/);
  assert.match(coachComment(context,'light')!,/knight on f3.*queen on d1/);
  assert.match(coachReply(context,'Why was Nc3 bad if I still have a small advantage?'),/Nxd4.*expose your queen.*Bxd1/);
});

test('exchange explanation requires an actual exposed-queen capture and both legal lines',()=>{
  const {assessment}=example(),fen=assessment.beforeFen;
  assert.equal(inspectExchange(fen,assessment.played.pv,assessment.best.lines[0].pv)?.pin.square,'f3');
  assert.equal(inspectExchange(fen.replace('3PP1b1','3PP3'),assessment.played.pv,assessment.best.lines[0].pv),undefined);
  assert.equal(inspectExchange(fen,assessment.played.pv,['d4d5']),undefined);
  assert.equal(inspectExchange(fen,[...assessment.played.pv,'a8a1'],assessment.best.lines[0].pv),undefined);
});

test('Show me teaches the original error immediately and keeps the unsafe recapture an explicit illustration',()=>{
  const context=example(),game={...createGame('w',1200),moves:[...context.moves,'cxd4']},saved=JSON.stringify(game);
  const hint=coachDemonstration(context,'why?')!,demo=openedDemonstration(hint);
  assert.match(demo.title,/misses an opportunity/);
  const branch=checkExploration({...explore(game,demo,'lesson',null),guideActive:true});
  assert.match(guideNarration(branch),/misses the chance.*Nxd4.*Bxd1/);
  assert.doesNotMatch(guideNarration(branch),/gets another piece into the game|now (attacks|controls) e4/);
  assert.match(guideOverview(branch).overview,/Nxd4.*Bxd1/,'the causal overview stays visible while longer continuations are checked');
  const illustration=branch.variations!.find(line=>line.role==='illustration')!;
  assert.equal(prepareContinuations([illustration])[0],illustration,'a deliberately bad example is never rewritten as a recommended line');
  let selected=selectVariation(branch,{lineId:illustration.id,ply:illustration.start+1});
  assert.match(guideNarration(selected),/is legal.*opens the diagonal.*g4.*d1/);
  selected=selectVariation(selected,{lineId:illustration.id,ply:illustration.moves.length});
  assert.match(guideNarration(selected),/takes the exposed queen.*not a recommendation/);
  assert.equal(replay(selected.moves).get('d1')?.type,'b');
  assert.equal(JSON.stringify(game),saved);
});

test('More detail adds pin and score context without a duplicate PV list',()=>{
  const context=example(),demo=openedDemonstration(coachDemonstration(context,'why?')!);
  const game={...createGame('w',1200),moves:context.moves};
  const branch=explore(game,demo,'lesson',null),text=guideOverview(branch);
  const html=renderToStaticMarkup(createElement(CoachGuide,{title:branch.title,...text,stepText:guideNarration(branch),step:branch.cursor,total:branch.moves.length,moves:branch.moves,variations:branch.variations,onReference:()=>{},onPrevious:()=>{},onNext:()=>{},onClose:()=>{}}));
  const details=html.match(/<details class="coach-details">[\s\S]*?<\/details>/)?.[0] ?? '';
  assert.match(details,/More detail/);assert.match(details,/pin is to the queen, not the king/);
  assert.doesNotMatch(details,/One engine line|One checked continuation|coach-variation-tree/);
  assert.equal((html.match(/class="coach-variation-tree"/g) ?? []).length,1);
});
