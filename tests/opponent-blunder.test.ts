import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analysisKey,type MoveAssessment} from '../src/analysis';
import {replay} from '../src/game';
import {opponentOpportunity,opponentOpportunityResponse} from '../src/opponentOpportunity';
import {coachReply} from '../src/coach';
import {coachDemonstration,opponentReplyDemonstration} from '../src/coachDemonstration';
import {localCoachEvidence} from '../src/localCoachEvidence';

const before=['a3','a6','e4','c5','Nf3','d6','d4','Bg4','Nc3','cxd4'];
const root=[...before,'Nb5'];

function assessment(moves:string[],best:string,reply:string[],bestValue:number,playedValue:number):MoveAssessment {
  const prefix=moves.slice(0,-1),board=replay(prefix),beforeFen=board.fen();
  const bestMove=replay(prefix).move(best),played=board.move(moves.at(-1)!),afterFen=board.fen();
  const line=(move:string,value:number,pv=[move])=>({depth:20,move,pv,score:{kind:'cp' as const,value}});
  return {key:analysisKey(moves),beforeFen,afterFen,mover:played.color,move:played.lan,
    best:{key:analysisKey(prefix),fen:beforeFen,depth:20,terminal:false,lines:[line(bestMove.lan,bestValue)]},
    played:line(played.lan,playedValue,[played.lan,...reply.map(san=>board.move(san).lan)])};
}

test('an opponent blunder offers two clues before giving its legal reply',()=>{
  const checked=assessment(root,'Qxd4',['e5','h3','Be6'],0,-350);
  const blunder=opponentOpportunity(root,'b',checked)!;
  assert.match(blunder.hint,/misses the chance to recover the pawn on d4/);
  assert.match(blunder.followUp,/e-pawn.*defend the pawn on d4/);
  assert.doesNotMatch(blunder.hint+blunder.followUp,/\be5\b/);
  assert.equal(blunder.suggestion?.san,'e5');
  assert.equal(opponentOpportunity(root,'w',checked),null);
  assert.equal(opponentOpportunity([...before,'Na2'],'b',checked),null);
});

test('a confirmed opponent grade survives a missing causal explanation',()=>{
  const moves=['e4'];
  const blunder=opponentOpportunity(moves,'b',assessment(moves,'d4',['a6'],0,-350))!;
  assert.match(blunder.hint,/stronger continuation.*don’t have a concrete explanation/);
  assert.equal(blunder.suggestion?.san,'a6');
  assert.doesNotMatch(blunder.hint+blunder.followUp,/\ba6\b/);
});

test('a supported opponent inaccuracy offers a central hint and conceals the reply until requested',()=>{
  const moves=['e4','d5','exd5','Nf6','Nc3','g6','Nf3','Bf5','Be2','a5','O-O','h5'];
  const checked=assessment(moves,'Bg7',['d4','Bg7','Nh4','Bg4'],80,180);
  const board=replay(moves.slice(0,-1));
  checked.best.lines[0].pv=['Bg7','d4','Nxd5','Nxd5','Qxd5'].map(san=>board.move(san).lan);
  const opportunity=opponentOpportunity(moves,'w',checked)!;
  assert.equal(opportunity.grade.kind,'inaccuracy');
  assert.match(opportunity.hint,/center.*attacking the bishop on f5.*pawn on d5/);
  assert.match(opportunity.followUp,/recover the pawn on d5 sooner.*pawn on d2.*bishop on c1/);
  assert.doesNotMatch(opportunity.hint+opportunity.followUp,/\b(?:d4|Nh4)\b/);
  const context={moves,assessment:checked,human:'w' as const,book:null};
  const why='Why was Black’s last move an inaccuracy?';
  const answer=coachReply(context,why);
  assert.deepEqual(localCoachEvidence(context,why,'After 6...h5',answer)?.facts,[answer]);
  assert.deepEqual(localCoachEvidence(context,`${why} What about f5?`,'After 6...h5',answer,{guideFacts:['7.d4: You move the pawn to d4.']})?.facts,[answer]);
  const guide=opponentReplyDemonstration(context)!;
  assert.match(guide.title,/Why 7.d4 works/);
  assert.match(guide.overview!,/claims space and opens a diagonal for the bishop on c1/);
});

test('a legal line without a causal explanation does not answer why or create an unsolicited guide',()=>{
  const moves=['a3'],checked=assessment(moves,'d4',['a6','h3'],180,80);
  const context={moves,assessment:checked,human:'b' as const,book:null};
  const question='Why was White’s last move an inaccuracy?';
  assert.equal(opponentOpportunity(moves,'b',checked),null);
  const reply=coachReply(context,question);
  assert.match(reply,/haven’t found a clear chess explanation/);
  assert.equal(localCoachEvidence(context,question,'After 1.a3',reply),undefined);
  assert.equal(coachDemonstration(context,question,reply),null);
  assert.ok(coachDemonstration(context,'show the continuation'));
});

test('reply feedback distinguishes solving the idea, a sound alternative, and a new blunder',()=>{
  const blunder=opponentOpportunity(root,'b',assessment(root,'Qxd4',['e5','h3','Be6'],0,-350))!;
  const correct=[...root,'e5'],other=[...root,'h6'];
  const correctCheck=assessment(correct,'e5',[],-350,-350);
  assert.match(opponentOpportunityResponse(correct,blunder,correctCheck)!,/^Exactly!.*protects the pawn on d4.*on e5.*Qxd4.*exd4.*queen/);
  assert.match(opponentOpportunityResponse(other,blunder,assessment(other,'e5',[],-350,-320))!,/h6 is a sound reply.*pawn on d4/);
  assert.match(opponentOpportunityResponse(other,blunder,assessment(other,'e5',[],-350,50))!,/h6 was a blunder.*stronger way to use the opportunity/);
  const defendedButLost=[...root,'Nc6'];
  assert.match(opponentOpportunityResponse(defendedButLost,blunder,assessment(defendedButLost,'e5',[],-350,50))!,/Nc6 was a blunder.*adds a defender to d4.*Nbxd4 Nxd4.*still costs you the pawn/);
  assert.equal(opponentOpportunityResponse(other,blunder,correctCheck),null);
  assert.equal(opponentOpportunityResponse(correct,blunder),null);
});
