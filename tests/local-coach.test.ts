import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeLocalCoachReply,decodeCoachRequest,type CoachRequest} from '../src/localCoachProtocol';
import {coachFocus,localCoachEvidence} from '../src/localCoachEvidence';
import {resolveCoachTarget} from '../src/coachTarget';
import {coachReply} from '../src/coach';
import {replay} from '../src/game';
import type {MoveAssessment} from '../src/analysis';

const moves=['d4','Nf6','c4','e6','Nc3','Bb4','e3','O-O','Bd3','d5'];
const request:CoachRequest={question:'What am I missing?',position:'After 5...d5',topic:'position',followUp:false,
  facts:['The bishop on b4 pins the knight on c3 to the king.','The pawn on d5 attacks the pawn on c4.']};

test('a composed answer only inserts checked notation and rejects invalid references and unsupported tactical claims',()=>{
  assert.deepEqual(decodeCoachRequest(request),{...request,previous:undefined});
  const evidence=(fact:number,transition='')=>({fact,transition});
  assert.equal(composeLocalCoachReply(request,{segments:[evidence(1,'Start with the center.'),evidence(0,'Then look at how your pieces are tied down.')]}),
    'Start with the center. The pawn on d5 attacks the pawn on c4. Then look at how your pieces are tied down. The bishop on b4 pins the knight on c3 to the king.');
  for(const value of [null,4,[],{segments:[evidence(0)],move:'Qh7#'}, {segments:[evidence(0),evidence(0)]}, {segments:[evidence(2)]},
    {segments:[]}, {segments:[{fact:'0',transition:''}]}])
    assert.equal(composeLocalCoachReply(request,value),null,JSON.stringify(value));
  for(const transition of ['Play Qh7.','Play Qh７.','The knight is pinned.','It is a forced win.','+3.'])
    assert.equal(composeLocalCoachReply(request,{segments:[evidence(1,transition)]}),request.facts[1],transition);
  assert.equal(decodeCoachRequest({...request,followUp:true}),null);
  assert.equal(decodeCoachRequest({...request,facts:[]}),null);
});

test('a scoped follow-up gets the prior answer but treats it as conversation, and a new position question drops it',()=>{
  const question='What is on c3?',board=moves.slice(0,7),path=[...board,'O-O'];
  const current={moves:board,book:null,human:'w' as const};
  const first=localCoachEvidence(current,question,'After 4.e3','')!;
  assert.ok(first.facts.includes('White has a knight on c3.'));
  const answer='White has a knight on c3.';
  const previous={question,answer,topic:first.topic};
  assert.equal(coachFocus('Why was that an inaccuracy?',previous).topic,'reason');
  const follow='Walk me through that.';
  assert.deepEqual(resolveCoachTarget(follow,path,'w',path.length,board).moves,board);
  const second=localCoachEvidence(current,follow,'After 4.e3','',{previous})!;
  assert.equal(second.followUp,true);
  assert.deepEqual(second.previous,previous);
  assert.ok(second.facts.some(fact=>fact.includes('c3')));
  assert.ok(!second.facts.includes(answer));
  const third=localCoachEvidence(current,'And then?','After 4.e3','',{previous:{question:follow,subject:question,answer,topic:'position'}})!;
  assert.ok(third.facts.some(fact=>fact.includes('c3')));
  const next='What can attack d5 from here?';
  assert.deepEqual(resolveCoachTarget(next,moves,'w',moves.length,board).moves,moves);
  assert.equal(coachFocus(next,previous).followUp,false);
  assert.equal(localCoachEvidence({...current,moves},next,'After 5...d5','',{previous})!.previous,undefined);
});

test('reasoning uses checked played steps and exposes alternative notation only after a deliberate request',()=>{
  const before=['f3','e5'],path=[...before,'g4'];
  const board=replay(path),bestBoard=replay(before);
  const assessment:MoveAssessment={key:path.join(' '),beforeFen:bestBoard.fen(),afterFen:board.fen(),move:'g2g4',mover:'w',
    played:{move:'g2g4',pv:['g2g4','d8h4'],depth:20,score:{kind:'mate',winner:'b',moves:1}},
    best:{key:before.join(' '),fen:bestBoard.fen(),depth:20,terminal:false,lines:[{move:'e2e4',pv:['e2e4'],depth:20,score:{kind:'cp',value:10}}]}};
  const context={moves:path,book:null,human:'w' as const,assessment};
  const why='Why was my last move a blunder?',detail=localCoachEvidence(context,why,'After 2.g4',coachReply(context,why))!;
  assert.ok(detail.facts.some(fact=>fact.includes('Qh4#') && /checkmate/i.test(fact)));
  assert.ok(!detail.facts.some(fact=>fact.includes('2.e4')));
  const line='What could I have played instead?';
  assert.ok(localCoachEvidence(context,line,'After 2.g4',coachReply(context,line))!.facts.some(fact=>fact.includes('2.e4')));
  assert.equal(localCoachEvidence(context,'Just a hint','After 2.g4','Think about the diagonal.'),undefined);
  assert.equal(localCoachEvidence(context,'And then?','After 2.g4','',{previous:{topic:'reason',question:'Just a hint',answer:'Think about the diagonal.'}}),undefined);
  const stale={...context,assessment:{...assessment,key:'elsewhere'}};
  assert.equal(localCoachEvidence(stale,why,'After 2.g4',coachReply(stale,why)),undefined);
});

test('plans provide the relevant evidence without a recap, and pasted records stay out of prompts',()=>{
  const context={moves,book:null,human:'w' as const};
  const guidance='Black’s pawn on d5 is supported by the pawn on e6. Look for a way to challenge that support.';
  const plan=localCoachEvidence(context,'What are some good plans for White?','After 5...d5',guidance)!;
  assert.equal(plan.topic,'plan');
  assert.deepEqual(plan.facts,[guidance]);
  const gameRecord='[Event "Synthetic fixture"]';
  assert.equal(localCoachEvidence(context,'Who invented chess?','After 5...d5',coachReply(context,'Who invented chess?')),undefined);
  assert.equal(localCoachEvidence(context,gameRecord,'After 5...d5',''),undefined);
  assert.equal(localCoachEvidence(context,'Walk me through that.','After 5...d5','',{previous:{question:gameRecord,answer:'Unrelated.',topic:'position'}})?.previous,undefined);
});
