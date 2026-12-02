import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnalysisQueue,createAnalysisCache,seedContinuationEvidence,type Analyst } from '../src/analysisQueue';
import { replay } from '../src/game';
import { analysisKey,type MoveAssessment,type Observation } from '../src/analysis';
function deferred<T>() {let resolve!:(value:T)=>void;const promise=new Promise<T>(done=>{resolve=done;});return {promise,resolve};}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function observation(moves:readonly string[],depth=16):Observation {
  const board=replay(moves);const move=board.moves({verbose:true})[0];
  return {key:analysisKey(moves),fen:board.fen(),depth,terminal:false,lines:[{move:move?.lan ?? null,pv:move ? [move.lan] : [],depth,score:{kind:'cp',value:20}}]};
}
function assessment(before:readonly string[],san:string,depth=16):MoveAssessment {
  const board=replay(before),beforeFen=board.fen(),move=board.move(san),best=observation(before,depth);
  best.lines[0]={move:move.lan,pv:[move.lan],depth,score:{kind:'cp',value:20}};
  return {key:analysisKey([...before,san]),beforeFen,afterFen:board.fen(),move:move.lan,mover:move.color,best,played:best.lines[0]};
}
async function bounded<T>(promise:Promise<T>):Promise<T> {
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('queue test timed out')),2000);})]);}
  finally{clearTimeout(timer);}
}

test('advancing a game retains the unfinished review and publishes grades before fresh scores',async()=>{
  const cache=createAnalysisCache(),started=deferred<void>(),release=deferred<void>(),done=deferred<void>();
  const events:{review:string|undefined;score:boolean}[]=[];
  let first=true;
  const engine:Analyst={
    analyze:async moves=>observation(moves),
    assess:async(before,san)=>{if(first){first=false;started.resolve();await release.promise;}return assessment(before,san);},
    dispose:()=>{},
  };
  const queue=new AnalysisQueue(cache,()=>{
    events.push({review:cache.reviews.get('e4'),score:cache.observations.has('e4')});
    if(cache.observations.has('e4 e5'))done.resolve();
  },()=>engine);
  try {
    queue.request(['e4'],true,true);await bounded(started.promise);
    queue.request(['e4','e5'],true,true);
    assert.equal(cache.reviews.get('e4'),'pending');
    release.resolve();await bounded(done.promise);
    assert.equal(cache.reviews.get('e4'),'ready');assert.equal(cache.reviews.get('e4 e5'),'ready');
    assert.ok(cache.assessments.has('e4'));assert.ok(cache.assessments.has('e4 e5'));
    assert.ok(events.filter(event=>event.score).every(event=>event.review==='ready'));
  } finally{queue.dispose();}
});

test('disposing the old game rejects late publications instead of updating another position',async()=>{
  const cache=createAnalysisCache(),started=deferred<void>(),release=deferred<void>();let changes=0;
  const queue=new AnalysisQueue(cache,()=>{changes++;},()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>{started.resolve();await release.promise;return assessment(before,san);},dispose:()=>{}}));
  queue.request(['e4'],true,true);await bounded(started.promise);queue.dispose();const count=changes;
  release.resolve();await tick();
  assert.equal(changes,count);assert.equal(cache.assessments.size,0);assert.equal(cache.observations.size,0);
});

test('insufficient comparison depth stays explicitly unavailable until a deliberate retry',async()=>{
  const cache=createAnalysisCache(),unavailable=deferred<void>(),ready=deferred<void>();let comparisons=0;
  const queue=new AnalysisQueue(cache,()=>{
    if(cache.observations.has('e4') && cache.reviews.get('e4')==='unavailable')unavailable.resolve();
    if(cache.reviews.get('e4')==='ready')ready.resolve();
  },()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>assessment(before,san,++comparisons===1 ? 15 : 16),dispose:()=>{}}));
  try {
    queue.request(['e4'],true,true);await bounded(unavailable.promise);
    assert.equal(cache.assessments.size,0);assert.match(cache.errors.get('e4')!,/matching depth 16/);
    queue.request(['e4'],true,true);await tick();assert.equal(comparisons,1);
    queue.retry(['e4'],true,true);await bounded(ready.promise);assert.equal(comparisons,2);assert.equal(cache.errors.has('e4'),false);
  } finally{queue.dispose();}
});

test('a failed analyst does not restart itself in a loop and can recover on retry',async()=>{
  const cache=createAnalysisCache(),failed=deferred<void>(),ready=deferred<void>();let comparisons=0;
  const queue=new AnalysisQueue(cache,()=>{
    if(cache.errors.has('e4'))failed.resolve();
    if(cache.reviews.get('e4')==='ready')ready.resolve();
  },()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>{if(++comparisons===1)throw new Error('worker unavailable');return assessment(before,san);},dispose:()=>{}}));
  try{
    queue.request(['e4'],true,true);await bounded(failed.promise);await tick();assert.equal(comparisons,1);
    queue.retry(['e4'],true,true);await bounded(ready.promise);assert.equal(comparisons,2);
  }finally{queue.dispose();}
});

test('pausing for an example retains requested reviews when the analyst is resumed',async()=>{
  const cache=createAnalysisCache(),done=deferred<void>();
  const first=new AnalysisQueue(cache,()=>{},()=>{throw new Error('should not start before pause');});
  first.request(['e4'],false,true);first.dispose();
  assert.equal(cache.reviews.get('e4'),'pending');
  const resumed=new AnalysisQueue(cache,()=>{if(cache.assessments.has('e4') && cache.assessments.has('d4'))done.resolve();},()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>assessment(before,san),dispose:()=>{}}));
  try{resumed.request(['d4'],true,true);await bounded(done.promise);assert.equal(cache.reviews.get('e4'),'ready');}
  finally{resumed.dispose();}
});

test('late shallow or incomplete review cannot replace a freshly checked continuation move',async()=>{
  for(const depth of [15,16]) {
    const cache=createAnalysisCache(),started=deferred<void>(),release=deferred<void>(),finished=deferred<void>();
    const fresh=assessment([],'e4',20);
    const queue=new AnalysisQueue(cache,()=>{if(cache.observations.has('e4'))finished.resolve();},()=>({
      analyze:async moves=>observation(moves),
      assess:async(before,san)=>{started.resolve();await release.promise;return assessment(before,san,depth);},dispose:()=>{},
    }));
    try {
      queue.request(['e4'],true,true);await bounded(started.promise);
      seedContinuationEvidence(cache,[{moves:['e4'],observation:fresh.best,assessment:fresh}]);
      release.resolve();await bounded(finished.promise);
      assert.equal(cache.assessments.get('e4'),fresh);assert.equal(cache.reviews.get('e4'),'ready');assert.equal(cache.errors.has('e4'),false);
    }finally{queue.dispose();}
  }
});

test('a comparison request reviews every proposed legal path through the same queue',async()=>{
  const cache=createAnalysisCache(),done=deferred<void>(),reviewed:string[]=[];
  const queue=new AnalysisQueue(cache,()=>{if(cache.assessments.has('e4 e5') && cache.assessments.has('e4 c5'))done.resolve();},()=>({analyze:async(moves,_restricted,depth)=>observation(moves,depth ?? 16),assess:async(before,san,best)=>{reviewed.push(analysisKey([...before,san]));return assessment(before,san,best?.depth ?? 16);},dispose:()=>{}}));
  try{queue.request(['e4'],true,true,['e4','e5'],[['e4','c5']]);await bounded(done.promise);assert.ok(reviewed.includes('e4 e5'));assert.ok(reviewed.includes('e4 c5'));assert.equal(cache.reviews.get('e4 c5'),'ready');}
  finally{queue.dispose();}
});

test('a recorded review covers its full main line and prioritizes a selected variation',async()=>{
  const cache=createAnalysisCache(),started=deferred<void>(),release=deferred<void>(),done=deferred<void>();
  const moves=['e4','e5','Nf3','Nc6','Bc4','Nf6','d3','Bc5'];
  const checked:string[]=[];
  const queue=new AnalysisQueue(cache,()=>{
    if(cache.reviews.get(analysisKey(moves))==='ready')done.resolve();
  },()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>{
    checked.push(analysisKey([...before,san]));
    if(checked.length===1){started.resolve();await release.promise;}
    return assessment(before,san);
  },dispose:()=>{}}));
  try{
    queue.reviewRecorded(moves);
    await bounded(started.promise);
    queue.request(['e4','c5'],true,true);
    release.resolve();
    await bounded(done.promise);
    assert.deepEqual(checked.slice(0,2),['e4','e4 c5']);
    assert.ok(moves.every((_,index)=>cache.reviews.get(analysisKey(moves.slice(0,index+1)))==='ready'));
    assert.equal(checked.filter(key=>key==='e4').length,1);
  }finally{queue.dispose();}
});

test('an interrupted recorded review resumes without replacing completed grades',async()=>{
  const cache=createAnalysisCache(),interrupted=deferred<void>(),done=deferred<void>();
  const moves=['e4','e5','Nf3'];
  const checked:string[]=[];
  let failed=false;
  const queue=new AnalysisQueue(cache,()=>{
    if(cache.recordedInterrupted)interrupted.resolve();
    if(cache.reviews.get(analysisKey(moves))==='ready')done.resolve();
  },()=>({analyze:async moves=>observation(moves),assess:async(before,san)=>{
    checked.push(san);
    if(san==='e5'&&!failed){failed=true;throw Error('Worker failed');}
    return assessment(before,san);
  },dispose:()=>{}}));
  try{
    queue.reviewRecorded(moves);
    await bounded(interrupted.promise);
    assert.equal(cache.reviews.get('e4 e5'),'unavailable');
    const first=cache.assessments.get('e4');
    queue.reviewRecorded(moves,true);
    await bounded(done.promise);
    assert.equal(cache.recordedInterrupted,false);
    assert.equal(cache.assessments.get('e4'),first);
    assert.deepEqual(checked,['e4','e5','e5','Nf3']);
  }finally{queue.dispose();}
});

test('an explicit full comparison upgrades an earlier shallow assessment and reuses a matching depth-20 root',async()=>{
  const cache=createAnalysisCache(),done=deferred<void>(),searched:number[]=[];
  cache.assessments.set('e4 e5',assessment(['e4'],'e5',16));cache.reviews.set('e4 e5','ready');
  const queue=new AnalysisQueue(cache,()=>{if(cache.assessments.get('e4 e5')?.best.depth===20)done.resolve();},()=>({analyze:async(moves,_move,depth)=>{searched.push(depth ?? 16);return observation(moves,depth ?? 16);},assess:async(before,san,best)=>assessment(before,san,best?.depth ?? 16),dispose:()=>{}}));
  try{queue.request(['e4'],false,false,undefined,[['e4','e5']]);await bounded(done.promise);assert.ok(searched.includes(20));assert.equal(cache.reviews.get('e4 e5'),'ready');assert.equal(cache.assessments.get('e4 e5')!.played.depth,20);}
  finally{queue.dispose();}
});
