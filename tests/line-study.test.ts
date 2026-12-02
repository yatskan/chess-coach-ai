import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,replay} from '../src/game';
import {analysisKey,type Observation} from '../src/analysis';
import {freePosition,explorationMove,returnToPositionRoot,retryAttempt,type Exploration} from '../src/exploration';
import {positionBrief,positionReply,candidateIdea,type PositionChoice} from '../src/positionCoach';
import {changeLearning} from '../src/positionLearning';
import {startLineStudy,selectLineMove,extendLine,closeLineStudy,lineNarration,navigateLineStudy,linePositionQuestion} from '../src/lineStudy';
import {ContinuationBuilder,type ContinuationAnalyst} from '../src/continuations';

const root=['a3','h6','e4','e5'];
function choices(moves:readonly string[],sans:string[]):PositionChoice[] {
  return sans.map(san=>{const board=replay(moves),move=board.move(san);return {key:analysisKey(moves),fen:move.before,move:move.lan,san:move.san,score:''};});
}
function source(moves:readonly string[],sans:string[]):Observation {
  return {key:analysisKey(moves),fen:replay(moves).fen(),depth:18,terminal:false,lines:choices(moves,sans).map(choice=>({depth:18,move:choice.move,pv:[choice.move],score:{kind:'cp',value:0}}))};
}
async function complete(state:Exploration,requests:string[][]=[]):Promise<Exploration> {
  let result=state;
  const engine:ContinuationAnalyst={dispose(){},async analyze(moves){requests.push([...moves]);const board=replay(moves),move=board.moves({verbose:true}).find(item=>{if(item.captured || /[+#]/.test(item.san))return false;const next=replay(moves);next.move(item.san);return !next.isGameOver();}) ?? board.moves({verbose:true})[0];return {key:analysisKey(moves),fen:board.fen(),depth:20,terminal:false,lines:[{depth:20,move:move.lan,pv:[move.lan],score:{kind:'cp',value:0}}]};}};
  const builder=new ContinuationBuilder(state.variations!,update=>{const line=update.lines.find(line=>line.id===result.activeVariation)!;result={...result,moves:line.moves,variations:update.lines,continuationProofs:[...state.continuationProofs ?? [],...update.proofs]};},()=>engine);
  builder.prioritize(state.activeVariation!);await builder.run();return result;
}
test('the learner remains the game-selected side across opponent turns and analysis entry',()=>{
  for(const human of ['w','b'] as const) {
    const moves=human==='w' ? ['e4']:['e4','e5'],game={...createGame(human,1200),moves};
    let branch=freePosition(game,moves,null);assert.equal(branch.learner,human);assert.equal(branch.attempt,undefined,'Analyze studies this board; the previous game move is not a new trial');
    branch=human==='w' ? explorationMove(branch,'e7','e5'):explorationMove(branch,'g1','f3');
    assert.equal(branch.attempt,undefined,'an opponent reply does not become the learner’s attempt');
    branch=human==='w' ? explorationMove(branch,'g1','f3'):explorationMove(branch,'b8','c6');
    assert.ok(branch.attempt);assert.equal(branch.attempt.learner,human);assert.equal(branch.learner,human);
    const id=branch.attempt.id;
    branch=human==='w' ? explorationMove(branch,'b8','c6'):explorationMove(branch,'b1','c3');
    assert.equal(branch.attempt?.id,id,'a subsequent opponent reply retains the actual new trial');
  }
});
test('opponent-turn hints, titles, and requested replies always coach the learner’s chosen color',()=>{
  const moves=['e4'],obs=source(moves,['e5','c5']),brief=positionBrief(moves,'w',obs);
  assert.equal(brief.title,'Let’s take a look together');assert.equal(brief.opponentTurn,true);assert.deepEqual(brief.choices,[]);
  assert.match(brief.intro,/prepare your response/);
  assert.doesNotMatch(brief.notes.join(' '),/Black’s king|your turn as Black|your pawn/);
  const reply=positionReply(moves,'w',obs,'just a hint');assert.match(reply,/your continuation|your response/);assert.doesNotMatch(reply,/Look at the open lines|Your turn as Black/);
  assert.equal(positionBrief(['e4','e5'],'b').title,'Let’s take a look together');
});
test('a requested candidate produces multiple complete legal branches, each further move searched at its own root',async()=>{
  const game={...createGame('w',1200),moves:root},saved=JSON.stringify(game),options=choices(root,['Nf3','Nc3']);
  let branch=startLineStudy(freePosition(game,root,null),options,options[0].move);
  assert.equal(branch.lineStudy?.learner,'w');assert.equal(branch.variations?.length,2);assert.equal(branch.cursor,root.length+1);
  assert.equal(startLineStudy(branch,options,options[0].move),branch,'old-root candidate cannot apply at the new position');
  const requests:string[][]=[];branch=await complete(branch,requests);
  assert.ok(branch.variations!.every(line=>line.moves.length===root.length+12 && line.check?.state==='ready'));
  assert.equal(requests.length,22);assert.ok(branch.continuationProofs!.every(proof=>proof.observation.depth===20 && proof.moves.length>root.length+1));
  for(const line of branch.variations!) {
    for(let ply=root.length;ply<=line.moves.length;ply++) {
      const selected=selectLineMove(branch,{lineId:line.id,ply});assert.equal(replay(selected.moves.slice(0,selected.cursor)).fen(),replay(line.moves.slice(0,ply)).fen());assert.equal(selected.learner,'w');
    }
  }
  assert.equal(JSON.stringify(game),saved);
});
test('continuing a checked line extends beyond the original batch while preserving the sibling',async()=>{
  const options=choices(root,['Nf3','Nc3']);let branch=await complete(startLineStudy(freePosition({...createGame('w',1200),moves:root},root,null),options,options[0].move));
  const old=branch.variations!.map(line=>[...line.moves]),active=branch.activeVariation;
  branch=await complete(extendLine(branch));
  assert.equal(branch.variations!.find(line=>line.id===active)!.moves.length,root.length+24);
  assert.deepEqual(branch.variations![1].moves,old[1]);assert.deepEqual(branch.variations![0].moves.slice(0,old[0].length),old[0]);
});
test('manual branching retains checked alternatives and close/reset/retry preserve lines without touching the game',async()=>{
  const game={...createGame('w',1200),moves:root},saved=JSON.stringify(game),options=choices(root,['Nf3','Nc3']);
  let branch=await complete(startLineStudy(freePosition(game,root,null),options,options[0].move));
  branch=selectLineMove(branch,{lineId:branch.variations![0].id,ply:root.length});
  branch=explorationMove(branch,'f1','c4');assert.equal(branch.variations!.length,3);assert.equal(branch.moves.at(-1),'Bc4');assert.equal(branch.verificationId,undefined);
  assert.ok(retryAttempt(branch).savedLines.length>=3);
  const closed=closeLineStudy(branch);assert.deepEqual(closed.moves,root);assert.equal(closed.lineStudy,undefined);assert.ok(closed.savedLines.length>=3);assert.equal(closed.learning?.showMoves,false);
  const earlier=navigateLineStudy(branch,1);assert.equal(earlier.lineStudy,undefined);assert.ok(earlier.savedLines.length>=3);assert.equal(earlier.cursor,1);
  const reset=returnToPositionRoot(branch);assert.equal(reset.lineStudy,undefined);assert.ok(reset.savedLines.length>=3);assert.equal(JSON.stringify(game),saved);
});
test('opponent replies in a requested line are explained as preparation for the fixed learner',()=>{
  let branch=freePosition({...createGame('w',1200),moves:root},root,null);
  const option=choices(root,['Nf3']);branch=startLineStudy(branch,option,option[0].move);
  branch=explorationMove(branch,'b8','c6');
  assert.equal(linePositionQuestion('Why is this move useful here?'),true);assert.equal(linePositionQuestion('why was 3.Nf3 weak?'),false);assert.equal(linePositionQuestion('why my last move?'),false);
  const narration=lineNarration(branch);assert.match(narration.text,/Black’s Nc6 is a reply to prepare for/);assert.doesNotMatch(narration.question,/How can Black|Your turn as Black/);
  const moves=['a3','h6','e4'],black=freePosition({...createGame('b',1200),moves},moves,null);
  const blackOptions=choices(moves,['e5']);const opened=startLineStudy(black,blackOptions,blackOptions[0].move);
  assert.equal(opened.lineStudy?.learner,'b');assert.equal(positionBrief(opened.moves,'b').title,'Let’s take a look together');
});

test('line explanations describe maintained pressure and opened bishop diagonals rather than only naming the reply',()=>{
  const ruy=['e4','e5','Nc3','Nf6','Nf3','Nc6','Bb5','Bd6'];
  assert.match(candidateIdea(['e4','e5','Nf3','Nc6','Bb5','a6'],'b5a4')!,/moves the bishop away from the pawn on a6/);
  assert.match(candidateIdea(ruy,'b5a4')!,/Ba4 keeps pressure on Black’s knight on c6.*new diagonal/);
  assert.match(candidateIdea(['e4','e5','Nf3'],'g7g6')!,/g6 opens a diagonal for Black’s bishop on f8/);
});
