import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replay,createGame} from '../src/game';
import {positionBrief,positionRequest,positionReply,candidateIdea} from '../src/positionCoach';
import {freePosition,tryPositionChoice,returnToPositionRoot,editPosition} from '../src/exploration';
import {changeLearning} from '../src/positionLearning';
import {coachReply} from '../src/coach';
import {analysisKey,type Observation,type MoveAssessment} from '../src/analysis';

// A synthetic variant with a3/h6 inserted; geometry/state tests, not engine ratings.
const root=['a3','h6','e4','c5','Nf3','d6','d4','Bg4','Nc3','cxd4','Nb5','e5'];
function observation(moves:readonly string[]=root,lines=['h3','c3']):Observation {
  return {key:analysisKey(moves),fen:replay(moves).fen(),depth:16,terminal:false,lines:lines.map((san,index)=>{const board=replay(moves),move=board.move(san);return {depth:16,move:move.lan,pv:[move.lan],score:{kind:'cp',value:-170-index*30}};})};
}

test('Analyze addresses the current side to move and describes the actual position before engine results arrive',()=>{
  const brief=positionBrief(root,'w');
  assert.equal(brief.title,'Let’s take a look together');assert.equal(brief.learner,'w');assert.equal(brief.intro,'');assert.equal(brief.state,'checking');
  assert.match(brief.notes.join(' '),/knight on f3.*queen on d1.*bishop on g4/);
  assert.ok(brief.prompts.some(question=>question.includes('pin on f3')));
  assert.deepEqual(brief.choices,[]);
  assert.deepEqual(brief.prompts,['How can White deal with the pin on f3?','How can White challenge the pawn on d4?']);
  assert.doesNotMatch(JSON.stringify(brief),/critical choice|What does it threaten|strong reply/);
});
test('fresh root candidates have position-specific ideas and cannot leak stale, shallow or illegal lines',()=>{
  const source=observation(),brief=positionBrief(root,'w',source,undefined,changeLearning(analysisKey(root),undefined,'moves'));
  assert.equal(brief.state,'ready');assert.deepEqual(brief.choices.map(item=>item.san),['h3','c3']);
  assert.match(brief.choices[0].idea!,/h3 attacks the bishop on g4.*knight on f3.*queen on d1/);
  assert.match(brief.choices[1].idea!,/c3 challenges Black’s pawn on d4/);
  assert.equal(positionBrief(root,'w',{...source,key:'other history'}).choices.length,0);
  assert.equal(positionBrief(root,'w',{...source,fen:replay([]).fen()}).choices.length,0);
  assert.equal(positionBrief(root,'w',{...source,depth:15}).choices.length,0);
  const bad={...source,lines:[{...source.lines[0],pv:['h2h3','a8a1']},source.lines[1]]};
  assert.deepEqual(positionBrief(root,'w',bad,undefined,changeLearning(analysisKey(root),undefined,'moves')).choices.map(item=>item.san),['c3']);
});
test('trying and comparing ideas preserves learner color, previous branches and the actual saved game',()=>{
  const game={...createGame('w',1200),moves:root},saved=JSON.stringify(game);
  let branch=freePosition(game,root,null);assert.equal(branch.perspective,'w');
  const choices=positionBrief(root,'w',observation(),undefined,changeLearning(analysisKey(root),undefined,'moves')).choices;
  branch=tryPositionChoice(branch,choices[0]);assert.equal(branch.moves.at(-1),'h3');assert.equal(replay(branch.moves).turn(),'b');
  assert.match(positionBrief(branch.moves,branch.perspective).intro,/Black to move.*prepare your response/);
  assert.equal(tryPositionChoice(branch,choices[0]),branch,'a stale White candidate cannot be applied during Black’s turn');
  branch=returnToPositionRoot(branch);assert.deepEqual(branch.moves,root);assert.equal(branch.savedLines[0].at(-1),'h3');
  branch=tryPositionChoice(branch,choices[1]);assert.equal(branch.moves.at(-1),'c3');
  assert.equal(branch.perspective,'w');assert.equal(JSON.stringify(game),saved);
});
test('manual position and proposed-move questions stay at the current root while historical questions remain historical',()=>{
  const snapshot=[...root];
  assert.equal(positionRequest('What should I play here?',root)?.intent,'position');
  const proposal=positionRequest('I am thinking of playing h3 because it attacks the bishop',root)!;
  assert.equal(proposal.intent,'proposal');assert.deepEqual(proposal.moves,[...root,'h3']);
  assert.equal(positionRequest('why h3?',root)?.intent,'proposal');
  assert.equal(positionRequest('How can White challenge the pawn on d4?',root)?.intent,'position');
  assert.deepEqual(positionRequest('How can White challenge the pawn on d4?',root)?.moves,root);
  assert.equal(positionRequest('why was 6...e5 good?',root),undefined);
  assert.equal(positionRequest('why was 6.Nb5 bad?',root),undefined);
  assert.deepEqual(root,snapshot);
});
test('the coach discusses a future move without playing it and explains the losing queen recapture',()=>{
  const beforeFen=replay(root).fen(),board=replay(root),move=board.move('Qxd4'),pv=[move.lan,board.move('exd4').lan];
  const assessment:MoveAssessment={key:analysisKey([...root,'Qxd4']),beforeFen,afterFen:replay([...root,'Qxd4']).fen(),mover:'w',move:move.lan,best:observation(),played:{depth:16,move:move.lan,pv,score:{kind:'cp',value:-900}}};
  const reply=coachReply({moves:[...root,'Qxd4'],assessment,human:'w',book:null,intent:'proposal'},'what about Qxd4?');
  assert.match(reply,/Qxd4 would let the pawn on e5 capture your queen on d4/);
  const rootReply=coachReply({moves:root,observation:observation(),human:'w',book:null,intent:'position'},'help me understand this position');
  assert.doesNotMatch(rootReply,/Your turn as White|Coaching you as White/);assert.match(rootReply,/knight on f3.*queen on d1/);assert.doesNotMatch(rootReply,/h3|c3/);
  assert.doesNotMatch(rootReply,/critical choice|Other moves gave away/);
  const pinQuestion='How can White deal with the pin on f3?';
  assert.equal(positionRequest(pinQuestion,root)?.intent,'position');
  assert.match(positionReply(root,'w',observation(),pinQuestion),/knight on f3.*queen on d1/);
  assert.doesNotMatch(positionReply(root,'w',observation(),pinQuestion),/h3|c3/);
  const pawnHint=positionReply(root,'w',observation(),'How can White challenge the pawn on d4?');
  assert.match(pawnHint,/pawn on d4 is supported by the pawn on e5/);
  assert.doesNotMatch(pawnHint,/c3|h3|pinned/);
});
test('both-color and source-game analysis use the actual turn, and terminal/error states cannot suggest moves',()=>{
  assert.equal(positionBrief(['e4'],'b').intro,'');assert.equal(positionBrief(['e4'],'b').learner,'b');
  assert.equal(positionBrief(['e4']).intro,'Black is to move in this position.');
  const terminal=positionBrief(['f3','e5','g4','Qh4#'],'w');
  assert.equal(terminal.state,'terminal');assert.deepEqual(terminal.choices,[]);assert.match(terminal.intro,/Black has won by checkmate/);
  assert.equal(positionBrief(root,'w',undefined,'failed').state,'unavailable');
  const state=freePosition({...createGame('w',1200),moves:root},root,null);
  assert.equal(editPosition({...state,perspective:undefined},'w').perspective,'w');
  assert.equal(editPosition({...state,source:{white:'White',black:'Black',date:'?',url:'https://example.com',relation:'exact'}},'w').perspective,undefined);
  assert.match(candidateIdea([...root,'h3'],'g4e6')!,/moves the bishop away from the pawn on h3/);
  assert.match(candidateIdea(root,'f1e2')!,/breaks the pin on the knight on f3.*queen on d1/);
});
