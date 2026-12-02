import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisKey,type Observation} from '../src/analysis';
import {asksForHint,asksForPieceHint,asksForSolution} from '../src/coachIntent';
import {replay} from '../src/game';
import {checkedPieceHint,pieceHintColor} from '../src/pieceHint';

const moves=['e4','e5','Nf3','Nc6'];
const line={move:'f1b5',pv:['f1b5','a7a6'],depth:20,score:{kind:'cp' as const,value:55}};
const observation:Observation={key:analysisKey(moves),fen:replay(moves).fen(),terminal:false,depth:20,lines:[line]};

test('a question about which piece to move asks for a piece hint and conceals the solution',()=>{
  for(const question of ['Which piece should I move?', 'Which pawn can White move?', 'Which of my pieces should I move?',
    'Tell me which piece I should move', 'Highlight the piece I should move', 'What piece should I move? No spoilers.']){
    assert.equal(asksForPieceHint(question),true,question);
    assert.equal(asksForHint(question),true,question);
    assert.equal(asksForSolution(question),false,question);
  }
  for(const question of ['Which piece did I move?', 'Which piece should I have moved?', 'Which square should I move to?', 'Which piece should I move to f4?', 'What move should I play?']){
    assert.equal(asksForPieceHint(question),false,question);
  }
  assert.equal(pieceHintColor('Which pawn can White move?','b'),'w');
  assert.equal(pieceHintColor('Which piece should I move?','b'),'b');
});

test('a verified piece hint only contains a legal origin on the selected board',()=>{
  assert.deepEqual(checkedPieceHint(moves,'w',observation),{square:'f1',piece:'b'});
  assert.equal(checkedPieceHint(moves,'b',observation),undefined);
  assert.equal(checkedPieceHint(moves,'w',{...observation,key:'elsewhere'}),undefined);
  assert.equal(checkedPieceHint(moves,'w',{...observation,fen:replay(moves.slice(0,-1)).fen()}),undefined);
  assert.equal(checkedPieceHint(moves,'w',{...observation,depth:15}),undefined);
  assert.equal(checkedPieceHint(moves,'w',{...observation,lines:[{...line,pv:['f1b5','a7a5','a1a8']}]}),undefined);
  assert.equal(checkedPieceHint(moves,'w',{...observation,lines:[{...line,move:'b2b4'}]}),undefined);
});
