import {conversationLessonEvidence} from '../src/lessonEvidence';
import type {Exploration} from '../src/exploration';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisKey,type MoveAssessment} from '../src/analysis';
import {replay,createGame} from '../src/game';
import {criticalMoment} from '../src/criticalMoments';
import {errorExplanation} from '../src/errorExplanation';
import {coachReply,coachComment} from '../src/coach';
import {coachDemonstration,openedDemonstration} from '../src/coachDemonstration';
import {explore} from '../src/exploration';
import {guideOverview} from '../src/guideNarration';
import {inspectTactic} from '../src/tacticalEvidence';

// Independent synthetic transposition with quiet moves, matching the public
// structural-regression motif rather than any saved learner game.
function structural(){
  const before=['h3','a6','e4','d5','exd5','c6','dxc6','Qc7','cxb7','Bxb7','Nf3','Nc6','d4'],moves=[...before,'e5'];
  const assessment:MoveAssessment={key:analysisKey(moves),beforeFen:replay(before).fen(),afterFen:replay(moves).fen(),mover:'b',move:'e7e5',best:{key:analysisKey(before),fen:replay(before).fen(),depth:20,terminal:false,lines:[{depth:20,move:'g8f6',pv:['g8f6'],score:{kind:'cp',value:240}}]},played:{depth:20,move:'e7e5',pv:['e7e5','f3e5','c6e5','d4e5'],score:{kind:'cp',value:380}}};
  return {moves,assessment,book:null,human:'w' as const};
}

test('an existing structural cause reaches chat and the guide as well as automatic commentary',()=>{
  const context=structural(),moment=criticalMoment(context.moves,context.assessment)!;
  assert.match(coachComment(context,'heavy')!,/exchange in the center.*knight on g8/);
  const why=coachReply(context,"why was black's last move a mistake?");assert.match(why,/exchange in the center.*knight on g8/);assert.match(why,/controls f6/);
  assert.equal(errorExplanation(context.moves,context.assessment,'w')?.lead,moment.lead);
  const demo=openedDemonstration(coachDemonstration(context,"why was black's last move a mistake?")!);assert.match(demo.overview!,/exchange in the center/);
  const branch=explore({...createGame('w',1200),moves:context.moves},demo,'shared',null);assert.match(guideOverview(branch).overview,/exchange in the center/);
  assert.match(coachReply({...context,human:'b'},'why? just a hint'),/exchange in the center/);assert.doesNotMatch(coachReply({...context,human:'b'},'why? just a hint'),/Nxe5|dxe5/);
});

test('stale, unsupported or explicitly unavailable checked evidence cannot fall back to a different line',()=>{
  const context=structural();assert.equal(errorExplanation(context.moves,{...context.assessment,key:'stale'},'w'),null);
  assert.equal(errorExplanation(context.moves,context.assessment,'w',null),null);
  const facts=inspectTactic(context.assessment)!;const modified={...facts,steps:[]};assert.equal(errorExplanation(context.moves,context.assessment,'w',modified),null);
  const best={...context.assessment,played:context.assessment.best.lines[0],move:'g8f6'};assert.equal(errorExplanation(context.moves,best,'w'),null);
});


test('checking future moves keeps the known root answer available; failed checks stay explicit',()=>{
  const context=structural(),demo=openedDemonstration(coachDemonstration(context,"why was black's last move a mistake?")!);
  const base=explore({...createGame('w',1200),moves:context.moves},demo,'checking',null);
  const checking={...base,verificationId:'checking',variations:[{id:'main',label:'Suggested continuation',role:'played',start:context.moves.length,moves:context.moves,check:{state:'checking',target:context.moves.length+3,known:context.moves.length}}]} as Exploration;
  assert.equal(conversationLessonEvidence(checking),undefined);
  assert.match(coachReply({...context,checkedFacts:conversationLessonEvidence(checking)},"why was black's last move a mistake?"),/exchange in the center/);
  const unavailable={...checking,variations:checking.variations!.map(line=>({...line,check:{...line.check!,state:'unavailable' as const}}))};
  assert.equal(conversationLessonEvidence(unavailable),null);
  assert.equal(errorExplanation(context.moves,context.assessment,'w',conversationLessonEvidence(unavailable)),null);
});
