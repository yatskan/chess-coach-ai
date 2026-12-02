import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisKey,type Observation} from '../src/analysis';
import {replay,createGame} from '../src/game';
import {positionBrief,positionReply,positionRequest} from '../src/positionCoach';
import {positionHint} from '../src/positionHints';
import {changeLearning,learningFor,learningRequest} from '../src/positionLearning';
import {freePosition,explorationMove,returnToPositionRoot,editPosition} from '../src/exploration';
import {resolveCoachTarget} from '../src/coachTarget';
import {coachReply} from '../src/coach';

// Synthetic geometry variant; scores are fixture metadata, not a rating claim.
const root=['a3','h6','e4','c5','Nf3','Nf6','Nc3','Nc6','d4','d6','d5','Ne5'];
function source(moves:readonly string[]=root):Observation {
  return {key:analysisKey(moves),fen:replay(moves).fen(),depth:18,terminal:false,
    lines:[['Nxe5','dxe5','f4'],['Bb5+','Ned7']].map((line,index)=>{
      const board=replay(moves),pv=line.map(san=>board.move(san).lan);
      return {depth:18,move:pv[0],pv,score:{kind:'cp',value:250-index*120}};
    })};
}
test('initial position teaching conceals every candidate and score while identifying the shared pawn defender',()=>{
  const brief=positionBrief(root,'w',source()),text=JSON.stringify(brief);
  assert.equal(brief.state,'ready');assert.equal(brief.showMoves,false);assert.deepEqual(brief.choices,[]);
  assert.match(text,/knight on e5.*pawn on d6.*pawn on c5/);
  assert.doesNotMatch(text,/Nxe5|Bb5|f4|2\.5|1\.3|f3e5|f1b5/);
  assert.doesNotMatch(positionReply(root,'w',source(),'help me understand this position'),/Nxe5|Bb5|f4|2\.5/);
});
test('stronger hints derive the recapture structure and pawn lever from legal matched-root evidence without naming the answer',()=>{
  const next=positionHint(root,1,source()).notes.join(' '),stronger=positionHint(root,2,source()).notes.join(' ');
  assert.match(next,/two Black pawns on the e-file/);assert.match(next,/pawn on c5/);
  assert.match(stronger,/pawn advance.*new pawn on e5/);
  assert.doesNotMatch(next+stronger,/Nxe5|dxe5|f4|Bb5|2\.5/);
  const stale={...source(),key:'different history'};
  assert.doesNotMatch(positionHint(root,1,stale).notes.join(' '),/two Black pawns/);
  assert.doesNotMatch(positionHint(root,1,{...source(),depth:15}).notes.join(' '),/two Black pawns/);
  const illegal={...source(),lines:[{...source().lines[0],pv:['f3e5','a8a1']}]};
  assert.doesNotMatch(positionHint(root,1,illegal).notes.join(' '),/two Black pawns/);
});
test('requesting candidate analysis reveals its evaluations while initial hints remain concealed, scoped to the exact position',()=>{
  const key=analysisKey(root),moves=changeLearning(key,undefined,'moves');
  const brief=positionBrief(root,'w',source(),undefined,moves);
  assert.deepEqual(brief.choices.map(choice=>choice.san),['Nxe5','Bb5+']);
  assert.equal(brief.choices[0].score,'+2.5');
  assert.match(brief.choices[0].idea!,/equal-value piece exchange.*pawn on d6 recaptures on e5.*doubled pawns on the e-file.*support of c5/);
  assert.doesNotMatch(brief.choices[0].idea!,/f4|forced|wins a piece/);
  const scores=changeLearning(key,moves,'scores');
  assert.equal(positionBrief(root,'w',source(),undefined,scores).choices[0].score,'+2.5');
  assert.deepEqual(positionBrief(root,'w',source(),undefined,{...scores,key:'old position'}).choices,[]);
  assert.deepEqual(positionBrief(root,'w',source(),undefined,changeLearning(key,scores,'conceal')).choices,[]);
  assert.match(positionReply(root,'w',source(),'show candidate moves'),/2\.5/);
  assert.match(positionReply(root,'w',source(),'show evaluations'),/Evaluation: \+2\.5/);
});
test('hint language takes priority over solution words, and structural questions do not auto-select an answer',()=>{
  assert.equal(learningRequest('Show the answer? No spoilers, just a hint.'),'hint');
  assert.equal(learningRequest('Do not reveal the moves, please give me a hint'),'hint');
  assert.equal(learningRequest('another hint'),'more-hint');assert.equal(learningRequest('show candidate moves'),'moves');
  assert.equal(learningRequest('show scores'),'scores');
  assert.equal(learningRequest('hide solution'),'conceal');
  assert.equal(learningRequest('what is the evaluation?'),undefined);
  assert.equal(positionRequest('How could a central exchange change the pawn structure?',root)?.intent,'position');
  const scores=changeLearning(analysisKey(root),undefined,'scores');
  assert.doesNotMatch(positionReply(root,'w',source(),'just a hint',scores),/Nxe5|Bb5|2\.5/);
  const context={moves:root,human:'w' as const,book:null,observation:source(),analyzingPosition:true};
  assert.doesNotMatch(coachReply(context,'Why was the last move dubious?'),/Nxe5|Bb5|f4|2\.5/);
  assert.doesNotMatch(coachReply(context,'What is the opening?'),/Nxe5|Bb5|f4|2\.5/);
  const evalReply=coachReply(context,'evaluation here');
  assert.match(evalReply,/engine evaluation is \+2\.5/);assert.doesNotMatch(evalReply,/Nxe5|Bb5|f4/);
});
test('disclosure survives an explicitly requested move exploration, but resets on root reset, new branch and unrelated history',()=>{
  const game={...createGame('w',1400),moves:root},snapshot=JSON.stringify(game);
  let state=freePosition(game,root,null);assert.equal(learningFor(analysisKey(root),state.learning).showMoves,false);
  state={...state,learning:changeLearning(analysisKey(root),state.learning,'scores')};
  state=explorationMove(state,'f3','e5');assert.equal(state.moves.at(-1),'Nxe5');
  assert.equal(learningFor(analysisKey(state.moves),state.learning).showScores,true);
  assert.equal(learningFor(analysisKey(root),state.learning).showMoves,false);
  state=returnToPositionRoot(state);assert.equal(learningFor(analysisKey(root),state.learning).showMoves,false);
  state={...state,learning:changeLearning(analysisKey(root),state.learning,'moves')};
  assert.equal(editPosition(state,'w').learning?.showMoves,false);
  assert.equal(freePosition(game,root,null).learning?.showScores,false);
  assert.equal(JSON.stringify(game),snapshot);
});

test('a hint about Black’s last move stays on that position rather than the learner’s previous move',()=>{
  assert.deepEqual(resolveCoachTarget('Why was Black’s last move dubious? Just a hint, no spoilers.',root,'w',root.length,root.slice(0,-1)).moves,root);
  assert.deepEqual(resolveCoachTarget("Why was White's last move dubious?",root,'w').moves,root.slice(0,-1));
  assert.deepEqual(resolveCoachTarget('Why was the last move dubious?',root,'w').moves,root);
  assert.deepEqual(resolveCoachTarget('why my last move?',root,'w').moves,root.slice(0,-1));
});
