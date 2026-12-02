import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ContinuationBuilder,prepareContinuations} from '../src/continuations';
import type {StudyVariation} from '../src/variations';
import {replay,createGame} from '../src/game';
import {analysisKey,annotateMove,type Observation,type MoveAssessment} from '../src/analysis';
import {createAnalysisCache,seedContinuationEvidence} from '../src/analysisQueue';
import {coachReply} from '../src/coach';
import {coachDemonstration} from '../src/coachDemonstration';
import {explore,checkExploration} from '../src/exploration';
import {extendLine} from '../src/lineStudy';
import {wantsReplyContinuation} from '../src/coachIntent';

function observation(moves:readonly string[],uci:string,depth=20):Observation {
  return {key:analysisKey(moves),fen:replay(moves).fen(),depth,terminal:false,lines:[{move:uci,pv:[uci],depth,score:{kind:'cp',value:0}}]};
}
const proposal:StudyVariation={id:'main',label:'Stronger alternative',role:'better',start:0,moves:['e4','e5','Qh5','Nc6','Qxe5+']};

test('continuations use a fresh root for each move instead of endorsing a legal but bad PV tail',async()=>{
  const expected=['e4','e5','Nf3','Nc6','Bc4'],calls:string[]=[],updates:any[]=[];
  const builder=new ContinuationBuilder([proposal],update=>updates.push(update),()=>({
    analyze:async(moves,_restricted,depth,time)=>{
      assert.equal(depth,20);assert.equal(time,12000);calls.push(moves.join(' '));
      const board=replay(expected.slice(0,moves.length));const next=board.move(expected[moves.length]);
      return observation(moves,next.lan);
    },dispose:()=>{},
  }));
  await builder.run();
  const last=updates.at(-1);assert.deepEqual(last.lines[0].moves,expected);
  assert.deepEqual(last.lines[0].sourceMoves,proposal.moves);
  assert.equal(last.lines[0].label,'Alternative line');assert.equal(last.lines[0].check.state,'ready');
  assert.deepEqual(calls,['e4','e4 e5','e4 e5 Nf3','e4 e5 Nf3 Nc6']);
  assert.equal(last.proofs.length,4);
  const cache=createAnalysisCache();seedContinuationEvidence(cache,last.proofs);
  for(const proof of last.proofs)assert.equal(annotateMove(cache.assessments.get(analysisKey(proof.moves)))?.kind,'best');
  assert.equal(cache.assessments.has('e4 e5 Qh5 Nc6 Qxe5+'),false);
});

test('incomplete roots leave the unchecked tail hidden and explicitly unavailable',async()=>{
  let final:any;
  const builder=new ContinuationBuilder([proposal],update=>{final=update;},()=>({analyze:async moves=>observation(moves,'e7e5',19),dispose:()=>{}}));
  await builder.run();
  assert.deepEqual(final.lines[0].moves,['e4']);assert.equal(final.lines[0].check.state,'unavailable');assert.equal(final.proofs.length,0);
});

test('leaving the example rejects late continuation results',async()=>{
  let resolve!:(value:Observation)=>void,updates=0;
  const pending=new Promise<Observation>(done=>{resolve=done;});
  const builder=new ContinuationBuilder([proposal],()=>{updates++;},()=>({analyze:()=>pending,dispose:()=>{}}));
  const run=builder.run();builder.dispose();resolve(observation(['e4'],'e7e5'));await run;
  assert.equal(updates,0);
});

test('a reply lesson grows a distinct checked branch for each side',async()=>{
  const main:StudyVariation={id:'main',label:'Suggested continuation',role:'played',start:0,moves:['e4'],check:{known:1,target:3,state:'checking'}};
  let final=[main];
  const builder=new ContinuationBuilder([main],update=>{final=update.lines;},()=>({
    analyze:async moves=>{
      const candidates=moves.length===1 ? ['e7e5','c7c5'] : analysisKey(moves)==='e4 e5' ? ['g1f3','f1c4'] : [replay(moves).moves({verbose:true})[0].lan];
      const result=observation(moves,candidates[0]);
      return {...result,lines:candidates.map(uci=>observation(moves,uci).lines[0])};
    },dispose:()=>{},
  }),true);
  await builder.run();
  assert.deepEqual(final[0].moves,['e4','e5','Nf3']);
  assert.deepEqual(final.find(line=>line.id==='reply-b')?.moves.slice(0,2),['e4','c5']);
  assert.deepEqual(final.find(line=>line.id==='reply-w')?.moves.slice(0,3),['e4','e5','Bc4']);
  assert.ok(final.every(line=>line.check?.state==='ready'));
  const state={...explore(createGame('w',1200),{title:'Example',moves:['e4'],start:0,replyLesson:true},'example',null),variations:final,guideActive:true,activeVariation:'reply-b'};
  const extended=extendLine(state);
  assert.deepEqual(extended.variations?.find(line=>line.id==='reply-b')?.check,{known:5,target:11,state:'checking'});
  assert.deepEqual(extended.variations?.[0],state.variations[0]);
});

test('short continuation questions keep their scope in an active reply lesson',()=>{
  for(const question of ['and then?', 'What happens next?', 'Keep going, please.', 'show me the rest'])assert.ok(wantsReplyContinuation(question));
  for(const question of ['why?', 'what happens after Bb5?', 'what next in the opening?', 'continue without showing moves'])assert.ok(!wantsReplyContinuation(question));
});

function badAdvice() {
  const moves=['e4','e5','Qh5','Nc6','Qxe5+'],before=moves.slice(0,-1),best=observation(before,'f1c4');
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen:best.fen,afterFen:replay(moves).fen(),mover:'w',move:'h5e5',best,played:{depth:20,move:'h5e5',pv:['h5e5','c6e5'],score:{kind:'cp',value:-900}}};
  return {moves,assessment,book:null,human:'w' as const,offeredLine:'Old stronger alternative'};
}

test('a refuted move offered by the coach is withdrawn, not defended as a normal learner mistake',()=>{
  const context=badAdvice(),question='why did you play 3.Qxe5+ in the stronger alternative? Your eval calls it a huge blunder';
  const reply=coachReply(context,question);
  assert.match(reply,/You’re right.*I included Qxe5\+.*fresh analysis.*blunder/);
  assert.match(reply,/I withdraw that recommendation/);assert.match(reply,/3.Bc4/);
  assert.doesNotMatch(reply,/doesn’t mean.*lost|Material is only|rather than treat the final number/);
  const demo=coachDemonstration(context,question)!;
  assert.equal(demo.title,'Correcting my continuation');assert.equal(demo.moves.at(-1),'Bc4');
  assert.equal(demo.teaching?.offeredLine,context.offeredLine);
});

test('runtime guide preparation hides unchecked tails and retains the old source for disputes',()=>{
  const context=badAdvice(),demo=coachDemonstration(context,'show continuation')!;
  const game={...createGame('w',1200),moves:context.moves};const saved=JSON.stringify(game);
  const checked=checkExploration(explore(game,demo,'example',null));
  assert.equal(checked.verificationId!==undefined,true);
  assert.deepEqual(checked.moves,context.moves);
  for(const line of checked.variations!)assert.ok(line.moves.length<=line.start+1);
  assert.ok(checked.variations!.some(line=>line.sourceMoves!.length>line.moves.length));
  assert.equal(JSON.stringify(game),saved);
  assert.equal(prepareContinuations(checked.variations!)[0].moves.length,checked.moves.length);
});
