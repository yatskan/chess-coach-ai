import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisKey,type Observation,type MoveAssessment} from '../src/analysis';
import {replay,createGame} from '../src/game';
import {activeAttempt,type LearningAttempt} from '../src/learningAttempts';
import {attemptFeedback,attemptReply,attemptRequest} from '../src/attemptCoach';
import {positionRequest} from '../src/positionCoach';
import {structuralProgress} from '../src/positionHints';
import {learningFor} from '../src/positionLearning';
import {freePosition,explorationMove,retryAttempt,returnToPositionRoot} from '../src/exploration';

// Synthetic legal variation and fixture scores; no private game or rating claim.
const root=['a3','h6','e4','c5','Nf3','Nf6','Nc3','Nc6','d4','d6','d5','Ne5'];
function observation(before:readonly string[],pv=['Nxe5','dxe5','f4'],score=250):Observation {
  const board=replay(before),moves=pv.map(san=>board.move(san).lan);
  return {key:analysisKey(before),fen:replay(before).fen(),depth:18,terminal:false,lines:[{depth:18,move:moves[0],pv:moves,score:{kind:'cp',value:score}}]};
}
function assessment(before:readonly string[],san:string,best=observation(before),tail:string[]=[],score=250):MoveAssessment {
  const board=replay(before),move=board.move(san),pv=[move.lan,...tail.map(san=>board.move(san).lan)];
  return {key:analysisKey([...before,san]),beforeFen:move.before,afterFen:move.after,mover:move.color,move:move.lan,best,played:{depth:best.depth,move:move.lan,pv,score:{kind:'cp',value:score}}};
}
function attempt(before:readonly string[]=root,san='Nxe5',anchor:readonly string[]=root):LearningAttempt {
  return {id:'trial',before:[...before],after:[...before,san],root:[...anchor],learner:replay(before).turn(),hint:learningFor(analysisKey(before))};
}
test('a correct trial receives its structural reason and a follow-up question without revealing the next answer or scores',()=>{
  const trial=attempt(),source=observation(root),comparison=assessment(root,'Nxe5',source,['dxe5','f4']);
  const feedback=attemptFeedback({attempt:trial,moves:trial.after,assessment:comparison,lessonObservation:source})!;
  assert.equal(feedback.state,'good');assert.equal(feedback.canExplore,true);
  assert.match(feedback.text,/finds the idea.*Nxe5.*d6 pawn onto e5.*doubled pawns on the e-file.*weakening c5/);
  assert.doesNotMatch(JSON.stringify(feedback),/f4|Bb5|\+2\.5|best score|stronger alternative/);
  const reply=attemptReply({attempt:trial,moves:trial.after,assessment:comparison,lessonObservation:source},'Why was that right?');
  assert.match(reply,/doubled pawns/);assert.match(reply,/trade is even in material/);assert.doesNotMatch(reply,/Black’s turn.*Look at the open lines|f4|Bb5/);
  const reveal=attemptReply({attempt:trial,moves:trial.after,assessment:comparison,lessonObservation:source,observation:observation(trial.after,['dxe5','f4'])},'show the replies');
  assert.match(reveal,/dxe5/);assert.match(reveal,/\+2\.5/);assert.doesNotMatch(reveal,/f4/);
});
test('opponent recapture advances the original lesson instead of replacing it with coaching for the other side',()=>{
  const trial=attempt(),source=observation(root),moves=[...trial.after,'dxe5'];
  const feedback=attemptFeedback({attempt:trial,moves,assessment:assessment(root,'Nxe5',source),lessonObservation:source})!;
  assert.match(feedback.text,/pawn from d6 has recaptured on e5.*doubled pawns/);
  assert.match(feedback.question,/Which pawn.*attack.*e5/);assert.equal(positionRequest(feedback.question,moves)?.intent,'position');assert.doesNotMatch(feedback.text+feedback.question,/f4/);
  assert.equal(structuralProgress(root,[...trial.after,'g6'],source),undefined);
  assert.equal(structuralProgress(root,moves,{...source,key:'unrelated'}),undefined);
  const lever=attempt(moves,'f4'),response=attemptFeedback({attempt:lever,moves:lever.after,assessment:assessment(moves,'f4',observation(moves,['f4']),[],240),lessonObservation:source})!;
  assert.equal(response.state,'good');assert.match(response.text,/f4 puts that new pawn on e5 under pressure/);
});
test('sound alternatives are accepted without claiming the exact engine first move is the only right choice',()=>{
  const trial=attempt(root,'Bb5+'),feedback=attemptFeedback({attempt:trial,moves:trial.after,assessment:assessment(root,'Bb5+',observation(root),['Ned7'],230)})!;
  assert.equal(feedback.state,'good');assert.match(feedback.text,/sound option too.*Bb5\+ gives check/);
  assert.doesNotMatch(feedback.text,/wrong|Nxe5|2\.5|2\.3/);
});
test('a losing attempt names its concrete consequence and continues with a hint, without exposing the solution',()=>{
  const before=[...root,'Nxe5','dxe5'],trial=attempt(before,'Qh5'),comparison=assessment(before,'Qh5',observation(before,['f4']),['Nxh5'],-900);
  const feedback=attemptFeedback({attempt:trial,moves:trial.after,assessment:comparison,lessonObservation:observation(root)})!;
  assert.equal(feedback.state,'retry');assert.match(feedback.text,/queen.*h5/);assert.doesNotMatch(feedback.text+feedback.question,/f4|score drop|don't.*explanation/);
  const hint=attemptReply({attempt:trial,moves:trial.after,assessment:comparison,lessonObservation:observation(root)},'another hint, no solution');
  assert.match(hint,/Which pawn.*e5/);assert.doesNotMatch(hint,/f4/);
});
test('pending, failed, stale, shallow and illegal comparisons cannot publish a confident success',()=>{
  const trial=attempt(),context={attempt:trial,moves:trial.after};
  assert.equal(attemptFeedback(context)?.state,'checking');assert.equal(attemptFeedback({...context,error:'failed'})?.state,'unavailable');
  const source=assessment(root,'Nxe5');
  assert.equal(attemptFeedback({...context,assessment:{...source,key:'other'}})?.state,'checking');
  assert.equal(attemptFeedback({...context,assessment:{...source,best:{...source.best,depth:15}}})?.state,'checking');
  assert.equal(attemptFeedback({...context,assessment:{...source,played:{...source.played,pv:[source.move,'a8a1']}}})?.state,'unavailable');
  assert.equal(attemptFeedback({...context,moves:root,assessment:source}),null);
});
test('retry preserves alternate trials, restores the attempted position and hides the answer; root/new game do not retain attempts',()=>{
  const game={...createGame('w',1400),moves:root},saved=JSON.stringify(game);
  let branch=freePosition(game,root,null);branch=explorationMove(branch,'f3','e5');
  const id=branch.attempt!.id;assert.deepEqual(branch.attempt?.before,root);
  branch=explorationMove(branch,'d6','e5');assert.equal(branch.attempt?.id,id,'opponent reply retains the learner attempt');
  branch=explorationMove(branch,'d1','h5');assert.notEqual(branch.attempt?.id,id);
  const before=branch.attempt!.before;branch=retryAttempt(branch,true);
  assert.deepEqual(branch.moves,before);assert.equal(branch.attempt,undefined);assert.equal(branch.learning?.showMoves,false);assert.equal(branch.learning?.hintStep,1);
  assert.ok(branch.savedLines.some(line=>line.at(-1)==='Qh5'));
  branch=explorationMove(branch,'f2','f4');assert.equal(branch.attempt?.after.at(-1),'f4');
  assert.equal(activeAttempt(branch.attempt,root),undefined);
  assert.equal(returnToPositionRoot(branch).attempt,undefined);assert.equal(freePosition(game,root,null).attempt,undefined);
  assert.equal(JSON.stringify(game),saved);
});
test('feedback follows explicit prospective/historical scope and works when Black is the learner',()=>{
  const trial=attempt();assert.equal(attemptRequest('why was that right?',trial,[]),true);
  assert.equal(attemptRequest('why was 5.Nc3 bad?',trial,root.slice(0,7)),false);
  assert.equal(attemptRequest('why was Black’s last move bad?',trial,root),false);
  assert.equal(attemptRequest('why was my last move good?',trial,trial.after),true);
  const black=attempt(['e4'],'e5',['e4']),feedback=attemptFeedback({attempt:black,moves:black.after,assessment:assessment(['e4'],'e5',observation(['e4'],['e5'],0),[],0)})!;
  assert.equal(feedback.state,'good');assert.match(feedback.title,/1\.\.\.e5/);assert.match(feedback.question,/White.*your idea.*respond/);
  let branch={...freePosition({...createGame('w',1400),moves:root},root,null),moves:['e4'],cursor:1};
  branch=explorationMove(branch,'e7','e5');const id=branch.attempt?.id;
  assert.equal(branch.learner,'w');assert.equal(branch.attempt,undefined);branch=explorationMove(branch,'g1','f3');assert.equal(branch.attempt?.learner,'w');assert.notEqual(branch.attempt?.id,id);
});

test('a checked reply that moves the exchange target away explains a weaker checking attempt without naming the solution',()=>{
  const trial=attempt(root,'Bb5+'),feedback=attemptFeedback({attempt:trial,moves:trial.after,assessment:assessment(root,'Bb5+',observation(root),['Ned7'],130)})!;
  assert.equal(feedback.state,'refine');assert.match(feedback.text,/knight away from e5 to d7.*answering your check/);assert.doesNotMatch(feedback.text,/Nxe5|f4|score/);
});

test('different actual replies update the discussion without narrating an unplayed recapture or leaking the next move',()=>{
  const trial=attempt(),source=observation(root),comparison=assessment(root,'Nxe5',source);
  const different=attemptFeedback({attempt:trial,moves:[...trial.after,'g6'],assessment:comparison,lessonObservation:source})!;
  assert.match(different.text,/has not recaptured the knight.*e5/);assert.doesNotMatch(different.text,/has recaptured|doubled pawns/);
  const before=[...root,'Nxe5','dxe5'],lever=attempt(before,'f4');
  const response=attemptFeedback({attempt:lever,moves:[...lever.after,'exf4'],assessment:assessment(before,'f4',observation(before,['f4'])),lessonObservation:source})!;
  assert.match(response.text,/exf4 takes the pawn on f4/);assert.match(response.question,/recapture on f4 safely.*piece more active/);assert.doesNotMatch(response.text+response.question,/Bxf4/);
});
