import {test} from 'node:test';
import assert from 'node:assert/strict';
import {positionInquiry} from '../src/positionInquiry';
import {coachReply} from '../src/coach';
import {resolveCoachTarget} from '../src/coachTarget';
import {localCoachEvidence} from '../src/localCoachEvidence';

const before=['d4','h6','Nf3'];
const after=[...before,'Nf6'];
const prompt='What is the pawn on g7 defending?';

test('a lesson answer distinguishes a defended piece from an empty controlled square',()=>{
  const answer='It’s defending **h6** and the knight on **f6**...';
  assert.equal(positionInquiry(before,answer),
    'The g7-pawn defends the pawn on h6. It also controls f6, which is empty on this board.');
  assert.equal(positionInquiry(after,answer,prompt),
    'Exactly. The g7-pawn defends the knight on f6 and the pawn on h6.');
  assert.equal(positionInquiry(after,prompt),
    'The g7-pawn defends the knight on f6 and the pawn on h6.');
  assert.match(positionInquiry(after,'I think it defends h6.',prompt)!,/^Exactly\./);
  assert.equal(positionInquiry(['g4','h6','g5','Nf6'],answer),'Which pawn do you mean?');
  assert.equal(positionInquiry(after,'Is it defending h6?'),undefined);
  assert.equal(positionInquiry(after,'It’s defending h6 but f6 is empty.',prompt),undefined);
});

test('a square in a fork objection refers to the selected board',()=>{
  const question="I don't understand. **d4** does not fork anything";
  assert.match(positionInquiry(after,question)!,/attacks no opposing piece\. It controls c5 and e5/);
  assert.match(positionInquiry(['d4','e5','Nf3','c5'],question)!,/attacks the pawn on c5 and the pawn on e5/);
  assert.equal(positionInquiry(after,'1.d4 does not fork anything'),undefined);
  assert.equal(positionInquiry(after,'why was d4 played?'),undefined);
});

test('a support follow-up lists the owner’s defenders on the selected board, including pawns',()=>{
  const position=['d4','Nc6','Nf3','d5','e4','e6','e5'];
  const live=[...position,'Na5','Nh4'];
  const context={moves:position,human:'w' as const,book:null,intent:'position' as const};
  for(const question of [
    '**e5** is already supported by the knight on **f3**. I cannot see any other piece that can support **e5**',
    'Which pieces could support the pawn on e5?',
    'What already supports the pawn on e5?',
  ]) {
    const reply=positionInquiry(position,question)!;
    assert.match(reply,/White’s pawn on e5 is supported by/);
    assert.match(reply,/pawn on d4/);
    assert.match(reply,/knight on f3/);
    assert.doesNotMatch(reply,/Black|c6/);
    assert.equal(coachReply(context,question),reply);
    assert.equal(localCoachEvidence(context,question,'After 4.e5',reply),undefined);
    assert.deepEqual(resolveCoachTarget(question,live,'w',live.length).moves,live);
    assert.doesNotMatch(positionInquiry(live,question)!,/knight on f3/);
  }
  assert.equal(positionInquiry(live,'After 4.e5, what supports the pawn on e5?'),undefined);
  assert.equal(positionInquiry(position,'What does the pawn on d4 support?'),undefined);
});

test('asking about defending a pawn with a knight checks the legal exchange on the viewed board',()=>{
  const position=['h3','h6','Nf3','Nc6','e4','d5','exd5','Nb4'];
  const live=[...position,'Nc3'];
  const question='Why not protect the **d5** pawn with my knight?';
  const target=resolveCoachTarget(question,live,'w',position.length);
  assert.deepEqual(target.moves,position);
  assert.equal(target.error,undefined);
  const reply=positionInquiry(position,question)!;
  assert.match(reply,/Nc3 adds a defender to d5.*Nxd5 Nxd5 Qxd5.*costs you the pawn/);
  assert.equal(positionInquiry(position,'Can I use a knight to defend the pawn on d5?'),reply);
  assert.equal(coachReply({moves:position,human:'w',book:null},question),reply);
  assert.doesNotMatch(reply,/\bc4\b/);
  assert.doesNotMatch(positionInquiry(position,`Just a hint. ${question}`)!,/Nc3|Nxd5/);
  assert.match(positionInquiry(live,question)!,/Black’s turn/);
  assert.deepEqual(resolveCoachTarget('Why was 3...d5 played?',live,'w').moves,position.slice(0,6));
});
