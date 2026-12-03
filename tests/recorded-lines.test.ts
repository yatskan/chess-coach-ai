import {test} from 'node:test';import assert from 'node:assert/strict';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {replay} from '../src/game';import {analysisKey,annotateMove,type MoveAssessment,type Observation} from '../src/analysis';import {parseProposals} from '../src/moveProposals';import {positionRequest} from '../src/positionCoach';import {refersToPlayedLine} from '../src/playedLineIntent';import {resolveRecordedLine,recordedPaths,recordedLineReply,guideSimilarReplyNote} from '../src/recordedLine';import {RecordedLineCoach} from '../src/RecordedLineCoach';import {inspectTactic,tacticLead,tacticSummary,tacticExplanation,tacticHint} from '../src/tacticalEvidence';import type {Exploration} from '../src/exploration';
// Independent legal geometry with quiet extra moves; no learner PGN is retained.
const before=['h3','h6','e4','c5','Nf3','a6','d4'],position=[...before,'d5'],actual=[...position,'exd5','Qxd5'];
function assessment(root:readonly string[],san:string,bestSan:string,pv:readonly string[],bestValue:number,playedValue:number):MoveAssessment{
 const b=replay(root),beforeFen=b.fen(),move=b.move(san),afterFen=b.fen(),line=[move.lan,...pv.map(s=>b.move(s).lan)],best=replay(root).move(bestSan);
 return {key:analysisKey([...root,move.san]),beforeFen,afterFen,mover:move.color,move:move.lan,best:{key:analysisKey(root),fen:beforeFen,depth:20,terminal:false,lines:[{depth:20,move:best.lan,pv:[best.lan],score:{kind:'cp',value:bestValue}}]},played:{depth:20,move:move.lan,pv:line,score:{kind:'cp',value:playedValue}}};
}
function comparison(){const first=assessment(position,'exd5','dxc5',['Nf6'],156,150),second=assessment(actual.slice(0,-1),'Qxd5','Nf6',['Nc3','Qd7','dxc5'],145,241);return {first,second,map:new Map([[first.key,first],[second.key,second]])};}
const question='What about the line I played with 5.exd5 Qxd5?';
test('explicit recorded-line language outranks what-about proposals while hypothetical requests stay prospective',()=>{
 for(const text of [question,'Could you explain the line we played?','our actual game','in my game','the continuation I chose'])assert.equal(refersToPlayedLine(text),true,text);
 for(const text of ['What if I played exd5?','Suppose I had played exd5','Could I have played exd5?','In my game, what if I played exd5?','I am thinking of playing exd5','exd5','what about this move'])assert.equal(refersToPlayedLine(text),false,text);
 assert.equal(parseProposals(question,actual),null);assert.equal(positionRequest(question,actual),undefined);assert.equal(parseProposals('What if I played exd5?',position)!.entries[0].san,'exd5');
});
test('recorded SAN is resolved as a sequential historical line, never as independent legal moves on the final board',()=>{
 const copy=[...actual],line=resolveRecordedLine(question,actual)!;assert.equal(line.start,8);assert.deepEqual(line.moves,actual);assert.deepEqual(recordedPaths(line),[actual.slice(0,9),actual]);assert.equal(line.error,undefined);assert.deepEqual(actual,copy);
 const black=resolveRecordedLine('The line I played with 5...Qxd5',actual)!;assert.equal(black.start,9);assert.deepEqual(black.moves,actual);
 assert.match(resolveRecordedLine('The line I played with 6.exd5 Qxd5',actual)!.error!,/complete sequence/);
 assert.equal(resolveRecordedLine('What if I played exd5?',actual),null);assert.match(resolveRecordedLine('The line I played Nf3',['Nf3','Nf6','Ng1','Ng8','Nf3','Nf6'])!.error!,/more than once/);
});
test('the recorded discussion accepts a near-equivalent capture and explains the actual queen recapture',()=>{
 const {map}=comparison(),line=resolveRecordedLine(question,actual)!,reply=recordedLineReply(line,map);assert.match(reply,/continuation you played.*5.exd5.*5...Qxd5/);assert.match(reply,/exd5 is also a strong choice.*dxc5/);assert.match(reply,/Very little separates them/);assert.match(reply,/Inaccuracy.*Qxd5.*attack.*queen/);assert.doesNotMatch(reply,/not legal|can’t find|capture that wins material/);
});
test('a recapturable pawn is not advertised as an automatic material win, even when the PV delays that recapture',()=>{
 const a=assessment(before,'d5','cxd4',['exd5','Nf6','dxc5','e6','b4','exd5'],20,150),facts=inspectTactic(a)!;
 assert.equal(facts.consequences?.capture?.origin==='d5',false);assert.ok(facts.consequences?.queenRecapture);assert.match(tacticLead(facts,'w')!,/development time against the queen if it recaptures/);assert.doesNotMatch(tacticLead(facts,'w')!,/wins material|Nc3|exd5/);assert.doesNotMatch(tacticHint(facts,'w'),/Nc3/);
 assert.match(tacticSummary(facts,'w'),/exd5 Qxd5.*Nc3/);assert.match(tacticExplanation(facts,'w'),/restores the material balance.*Nc3/);
 const board=replay(position);board.move('exd5');board.move('Qxd5');const move=board.move('Nc3');assert.equal(move.from,'b1');assert.ok(board.attackers('d5','w').includes('c3'));
});
test('optional guide details mention close replies without grading a different move from the game',()=>{
 const {first}=comparison(),root=first.best,shown=replay(position).move('dxc5'),observation:Observation={...root,lines:[root.lines[0],first.played]},moves=[...position,'dxc5'];
 const source=assessment(before,'d5','cxd4',['exd5','Nf6'],20,150),branch={teaching:{mode:'consequence',moves:position,assessment:source},variations:[{id:'main',role:'played',moves,start:position.length,label:'Played line'}],continuationProofs:[{moves,observation,assessment:{...first,key:analysisKey(moves),move:shown.lan,afterFen:shown.after,played:observation.lines[0]}}]} as Exploration;
 const earlier={...first,best:{...root,depth:16,lines:[{...first.played,depth:16}]},played:{...first.played,depth:16}};assert.equal(annotateMove(earlier)?.kind,'best');assert.equal(annotateMove(first),null);
 assert.equal(guideSimilarReplyNote(branch,actual),'White played exd5 in the game. dxc5 is another option of similar strength from that position.');
 const proof=branch.continuationProofs![0],weaker={...first.played,score:{kind:'cp' as const,value:-250}};
 assert.equal(guideSimilarReplyNote({...branch,continuationProofs:[{...proof,observation:{...observation,lines:[root.lines[0],weaker]}}]},actual),undefined);
 assert.equal(guideSimilarReplyNote(branch,moves),undefined);assert.equal(guideSimilarReplyNote({...branch,continuationProofs:[]},actual),undefined);
});
test('incomplete or stale historical comparisons offer checking/retry without declaring recorded moves illegal',()=>{
 const {first,map}=comparison(),line=resolveRecordedLine(question,actual)!;map.set(first.key,{...first,key:'stale'});assert.match(recordedLineReply(line,map),/Checking exd5/);assert.doesNotMatch(recordedLineReply(line,map),/exd5 is also a strong choice/);
 const html=renderToStaticMarkup(createElement(RecordedLineCoach,{line,assessments:map,errors:new Map([[first.key,'Unavailable']]),onRetry:()=>{},onExplore:()=>{}}));assert.match(html,/Retry exd5/);assert.match(html,/Explore played position/);assert.doesNotMatch(html,/not legal|first choice/);
});
