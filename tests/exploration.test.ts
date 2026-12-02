import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCoachTarget } from '../src/coachTarget';
import { explore,explorationMove,explorationSession } from '../src/exploration';
import { createGame,replay } from '../src/game';
import { coachDemonstration } from '../src/coachDemonstration';
import { coachReply } from '../src/coach';
import type { MoveAssessment } from '../src/analysis';

const sequence=['e4','e5','Nf3','Nc6','Bc4','Bc5','O-O','Nf6','Nc3','d6','h3','h6','d3','g5'];
test('named followups resolve 7.d3, not the later computer g5; ambiguity never silently switches moves',()=>{
  const target=resolveCoachTarget('you said 7.**d3** ?! - can you say why?',sequence,'w');
  assert.equal(target.label,'7.d3'); assert.equal(target.moves.length,13);
  assert.equal(target.moves.at(-1),'d3');
  assert.equal(resolveCoachTarget('why my last move?',sequence,'w').moves.length,13);
  assert.equal(resolveCoachTarget('why the computer move?',sequence,'w').moves.length,14);
  assert.equal(resolveCoachTarget('why?',sequence,'w',14,target.moves).moves.length,13);
  assert.ok(resolveCoachTarget('why 7.d4?',sequence,'w').error);
  assert.ok(resolveCoachTarget('why Nf3?', ['Nf3','Nf6','Ng1','Ng8','Nf3'],'w').error);
  const text=coachReply({moves:target.moves,book:null,human:'w'},'why?');
  assert.match(text,/still checking d3/);assert.doesNotMatch(text,/Your opponent|played g5/);
});

test('guided demonstrations and editable variations preserve the exact original game and saved alternatives',()=>{
  const game={...createGame('w',1500),moves:sequence}; const snapshot=JSON.stringify(game);
  const state=explore(game,{title:'Example',moves:['e4','e5','Nf3','Nc6','Bc4'],start:0},'message-1',null);
  assert.equal(state.cursor,0);assert.equal(explorationMove(state,'e2','e4'),state);
  let branch={...state,editable:true,cursor:2};
  branch=explorationMove(branch,'d2','d4');
  assert.deepEqual(branch.moves,['e4','e5','d4']);
  assert.deepEqual(branch.savedLines[0],state.moves);
  assert.equal(branch.cursor,3);assert.equal(branch.revision,1);
  assert.equal(explorationMove(branch,'a1','a8'),branch);
  assert.equal(JSON.stringify(game),snapshot);
  assert.equal(explorationSession(branch,game)?.moves.at(-1),'d4');
  assert.equal(explorationSession(branch,createGame('w',1500)),null);
  // The complete game position/history remain independently reproducible.
  assert.equal(replay(game.moves).history().length,14);
});

test('hint data stays private; an explicit solution gets a validated comparison branch',()=>{
  const moves=['f3','e5','g4'];const before=replay(moves.slice(0,-1));
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen:before.fen(),afterFen:replay(moves).fen(),mover:'w',move:'g2g4',
    best:{key:'f3 e5',fen:before.fen(),depth:16,terminal:false,lines:[{move:'e2e4',pv:['e2e4','g8f6'],depth:16,score:{kind:'cp',value:0}}]},
    played:{move:'g2g4',pv:['g2g4','d8h4'],depth:16,score:{kind:'mate',winner:'b',moves:1}}};
  const context={moves,assessment,book:null,human:'w' as const};
  const hint=coachDemonstration(context,'why was this a mistake?')!;
  assert.deepEqual(hint.moves,moves);assert.equal(hint.start,2);
  const noSpoilers=coachDemonstration(context,"Don’t show the solution; just a hint")!;
  assert.deepEqual(noSpoilers.moves,moves);
  assert.doesNotMatch(coachReply(context,"Don’t give me the answer, just a hint"),/engine preferred|e4 Nf6/);
  const solution=coachDemonstration(context,'show the line')!;
  assert.deepEqual(solution.moves,['f3','e5','e4','Nf6']);
  assert.deepEqual(solution.alternatives,[['f3','e5','g4','Qh4#']]);
  assessment.key='stale';assert.equal(coachDemonstration(context,'show the line'),null);
});

test('opening Show me uses the reviewed legal lesson, not parsed prose',()=>{
  const demo=coachDemonstration({moves:['e4','e5','Nf3'],book:null},'what opening is this?')!;
  assert.equal(demo.start,0);assert.deepEqual(demo.moves,['e4','e5','Nf3','Nc6','Bc4']);
});

test('editable analysis supports promotions for either side without writing the game',()=>{
  const moves=['a4','h5','a5','h4','a6','h3','axb7','hxg2'];
  const game={...createGame('w',1200),moves};const snapshot=JSON.stringify(game);
  let branch=explore(game,{title:'Promotions',moves,start:moves.length},'free',null,true);
  branch=explorationMove(branch,'b7','a8','n');
  assert.equal(replay(branch.moves).get('a8')?.type,'n');
  branch=explorationMove(branch,'g2','h1','q');
  assert.equal(replay(branch.moves).get('h1')?.color,'b');
  assert.equal(replay(branch.moves).get('h1')?.type,'q');
  assert.equal(JSON.stringify(game),snapshot);
});
