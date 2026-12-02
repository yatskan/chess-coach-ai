import {test} from 'node:test';
import assert from 'node:assert/strict';
import {continuedReasonQuestion} from '../src/questionContinuation';
import {asksForReason,asksForHint} from '../src/coachIntent';
import {resolveCoachTarget} from '../src/coachTarget';
import {coachReply} from '../src/coach';
import {replay} from '../src/game';
import type {MoveAssessment} from '../src/analysis';

test('a corrected move reference preserves the reason request and its original text',()=>{
  const prior='why was the last move weak?';
  for(const text of ['Sorry, I meant 2...Nc6.','Correction: **2…Nc6**','I meant exd5, rather.','Sorry, we meant O-O.']) {
    const query=continuedReasonQuestion(text,prior);assert.ok(query.startsWith(text));assert.equal(asksForReason(query),true);assert.equal(asksForHint(query),false);
  }
  const question='Sorry, I meant 2...Nc6',query=continuedReasonQuestion(question,prior),moves=['e4','e5','Nf3','Nc6'];
  assert.deepEqual(resolveCoachTarget(query,moves,'w').moves,moves);assert.equal(question,'Sorry, I meant 2...Nc6');
  for(const follow of ['but why exactly?','So, why was that weak?'])assert.deepEqual(resolveCoachTarget(follow,moves,'w',moves.length,moves.slice(0,2)).moves,moves.slice(0,2));
});

test('hint priority survives corrections and never silently upgrades to a full solution',()=>{
  const query=continuedReasonQuestion('Sorry, I meant 2...Nc6.','why was that bad? just a hint, no spoilers');
  assert.equal(asksForHint(query),true);assert.equal(asksForReason(query),true);
  assert.equal(continuedReasonQuestion('Sorry, why was 2...Nc6 weak?','a hint'), 'Sorry, why was 2...Nc6 weak?');
});

test('a correction does not invent an intent, move number or reply to unrelated prose',()=>{
  for(const [question,prior] of [['Sorry about the confusion.','why?'],['I meant a different plan.','why?'],['2...Nc6','why?'],['Sorry, I meant 2...Nc6','what is the weather?']])assert.equal(continuedReasonQuestion(question,prior),question);
  assert.equal(continuedReasonQuestion('Sorry, I meant 2...Nc6'), 'Sorry, I meant 2...Nc6');
});

test('a repeated opponent-error why can elaborate while an own-error hint stays hidden',()=>{
  const moves=['f3','e5','g4'],beforeFen=replay(moves.slice(0,-1)).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'g2g4',best:{key:'f3 e5',fen:beforeFen,depth:20,terminal:false,lines:[{depth:20,move:'e2e4',pv:['e2e4'],score:{kind:'cp',value:0}}]},played:{depth:20,move:'g2g4',pv:['g2g4','d8h4'],score:{kind:'mate',winner:'b',moves:1}}};
  const context={moves,assessment,book:null,human:'b' as const};
  const first=coachReply(context,'why was that a blunder?'),more=coachReply({...context,explainMore:true},'why was that a blunder?');
  assert.match(more,/force mate/);assert.notEqual(more,first);
  assert.doesNotMatch(coachReply({...context,human:'w',explainMore:true},'why? just a hint'),/Qh4/);
});
