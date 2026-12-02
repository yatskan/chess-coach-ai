import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseProposals,proposalPaths,proposalVerdict,proposedChoices} from '../src/moveProposals';
import {replay,createGame} from '../src/game';
import {analysisKey,type MoveAssessment} from '../src/analysis';
import {freePosition} from '../src/exploration';
import {startLineStudy,closeLineStudy} from '../src/lineStudy';
import {studyConversation,inStudyConversation} from '../src/studyConversation';
import {openingCourse,startOpeningStudy,openingStep,openingReply} from '../src/openingCourses';
import {validateBook} from '../src/openings';
import {positionGuidance} from '../src/positionHints';
import {changeLearning} from '../src/positionLearning';
import {studyNotes,studyOverview,studyReply,candidateQuestion,studyCandidateReference} from '../src/studyCommentary';
import {OpeningBackground} from '../src/OpeningBackground';
import {LineExplorer} from '../src/LineExplorer';
import {ProposalCoach} from '../src/ProposalCoach';

// Geometry variant with quiet moves: private supplied PGNs stay in temporary browser checks.
const root=['a3','h6','e4','d5','exd5','c6','dxc6','Qc7','cxb7','Bxb7','Nf3','Nc6','d4','e5'];
const focus='How can White challenge the pawn on e5?';
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
const noop=()=>{};
function evidence(moves:readonly string[],san:string):MoveAssessment {
 const before=replay(moves),board=replay(moves),move=board.move(san);
 const line={depth:20,move:move.lan,pv:[move.lan],score:{kind:'cp' as const,value:250}};
 return {key:analysisKey([...moves,san]),beforeFen:before.fen(),afterFen:board.fen(),move:move.lan,mover:move.color,best:{key:analysisKey(moves),fen:before.fen(),depth:20,terminal:false,lines:[line]},played:line};
}
test('prospective alternatives and long pawn notation are checked against this board, never searched in past history',()=>{
 const discussion=parseProposals('I am thinking either Nxd5 or d4xd5',root,focus)!;
 assert.equal(discussion.entries.length,2);assert.match(discussion.entries[0].reason!,/no opposing piece on d5/);assert.match(discussion.entries[1].reason!,/captures diagonally/);
 assert.deepEqual(new Set(discussion.suggested.map(move=>move.san)),new Set(['Nxe5','dxe5']));assert.deepEqual(proposalPaths(discussion),[]);assert.match(discussion.clarification!,/captures on e5/);
 assert.deepEqual(discussion.root,root);assert.doesNotMatch(JSON.stringify(discussion),/can’t find|move number/);
});
test('multiple legal proposals are normalized and independently queued without being played',()=>{
 const game={...createGame('w',1200),moves:root},saved=JSON.stringify(game),discussion=parseProposals('I am thinking either Nxe5 or d4xe5',root,focus)!;
 assert.deepEqual(discussion.entries.map(move=>move.san),['Nxe5','dxe5']);assert.deepEqual(proposalPaths(discussion),[[...root,'Nxe5'],[...root,'dxe5']]);
 assert.equal(JSON.stringify(game),saved);
 const mixed=parseProposals('Maybe Nxe5 or d4xd5',root,focus)!;
 assert.deepEqual(new Set(proposedChoices(mixed,new Map(),true).map(move=>move.san)),new Set(['Nxe5','dxe5']));
});
test('historical references keep their resolver while bare and either/or suggestions use the current position',()=>{
 assert.equal(parseProposals('Why was 4.Nf3 weak?',root,focus),null);assert.equal(parseProposals('What was Black’s last move?',root),null);
 assert.equal(parseProposals('Nxe5',root)!.entries[0].san,'Nxe5');assert.equal(parseProposals('why Nxe5?',root)!.entries[0].san,'Nxe5');
 assert.deepEqual(parseProposals('I am thinking either c5 or e5',['e4'])!.entries.map(move=>move.san),['c5','e5']);
});
test('plain-language captures refer to the target square on the current board',()=>{
 const question='I don’t see why I can’t take the free pawn on **e5**. What am I missing?';
 const discussion=parseProposals(question,root)!;
 assert.deepEqual(new Set(discussion.entries.map(move=>move.san)),new Set(['Nxe5','dxe5']));
 assert.deepEqual(new Set(parseProposals('Can I capture Black’s pawn on E5?',root)!.entries.map(move=>move.san)),new Set(['Nxe5','dxe5']));
 assert.match(parseProposals('Take on d5?',root)!.entries[0].reason!,/no legal capture on d5/);
 assert.equal(parseProposals('Take a look at the pawn on e5.',root),null);
 assert.equal(parseProposals('Why was 7...e5 played?',root),null);
});
test('a proposed move receives qualified strength and a concrete purpose; stale evidence cannot praise it',()=>{
 const discussion=parseProposals('Nxe5',root)!,entry=discussion.entries[0],comparison=evidence(root,'Nxe5');
 assert.match(proposalVerdict(root,entry,comparison,'w'),/engine’s first choice.*takes Black’s pawn on e5/);
 assert.match(proposalVerdict(root,entry,{...comparison,key:'old history'},'w'),/^Checking/);
 assert.match(proposalVerdict(root,entry,{...comparison,best:{...comparison.best,depth:15}},'w'),/^Checking/);
 const choices=proposedChoices(discussion,new Map([[comparison.key,comparison]]));assert.equal(choices[0].score,'+2.5');
});
test('an unavailable proposal comparison offers recovery rather than an endless checking message',()=>{
 const discussion=parseProposals('Nxe5',root)!,key=analysisKey([...root,'Nxe5']);
 const markup=renderToStaticMarkup(createElement(ProposalCoach,{discussion,assessments:new Map(),errors:new Map([[key,'Analysis unavailable']]),human:'w',onStudy:noop,onRetry:noop}));
 assert.match(markup.replace(/<[^>]*>/g,''),/comparison for Nxe5 is unavailable/);assert.match(markup,/Retry Nxe5/);assert.doesNotMatch(markup,/Checking Nxe5/);
});
test('hints about a supported central pawn provide distinct usable guidance before exhausting',()=>{
 const hints=[0,1,2].map(step=>positionGuidance(root,step));assert.equal(new Set(hints.map(hint=>hint.notes.join(' '))).size,3);
 assert.match(hints[1].notes[0],/queen on c7.*knight on c6/);assert.match(hints[2].notes[0],/pawn.*knight.*both capture on e5/);
 assert.equal(hints[0].hintAvailable,true);assert.equal(hints[1].hintAvailable,true);assert.equal(hints[2].hintAvailable,false);
 assert.doesNotMatch(hints.map(hint=>hint.notes[0]).join(' '),/Nxe5|dxe5|\+2\.5/);
});
test('candidate and opening studies isolate conversation and return to the original analysis with its own thread',()=>{
 const game={...createGame('w',1200),moves:root},saved=JSON.stringify(game),initial=freePosition(game,root,null),scope=studyConversation(initial)!;
 const discussion=parseProposals('Nxe5 or dxe5',root)!,choices=proposedChoices(discussion,new Map());
 const candidates=startLineStudy(initial,choices,choices[0].move);assert.notEqual(studyConversation(candidates),scope);assert.equal(candidates.attempt,undefined);
 assert.equal(inStudyConversation({sessionId:initial.id,studyId:scope},candidates),false);
 assert.equal(inStudyConversation({sessionId:initial.id,studyId:studyConversation(candidates)},candidates),true);
 const course=openingCourse(['e4','d5','exd5','Nf6','d4','Nxd5'],book)!;
 const opening=startOpeningStudy(candidates,course);assert.notEqual(studyConversation(opening),studyConversation(candidates));assert.equal(opening.cursor,0);assert.equal(replay(opening.moves.slice(0,opening.cursor)).fen(),replay([]).fen());
 const restored=closeLineStudy(opening);assert.deepEqual(restored.moves.slice(0,restored.cursor),root);assert.equal(studyConversation(restored),scope);assert.equal(JSON.stringify(game),saved);
});
test('opening courses start at move one and teach legal named routes, critical choices and sourced history',()=>{
 const course=openingCourse(['e4','d5','exd5','c6','dxc6','Nxc6'],book)!;assert.equal(course.name,'Scandinavian Defense');
 assert.ok(course.routes.some(route=>route.id==='modern'));assert.ok(course.routes.some(route=>route.id==='gambit'));assert.match(course.history!.text,/Anand.*Kasparov.*1995/);
 for(const route of course.routes)assert.doesNotThrow(()=>replay(route.moves));
 let study=startOpeningStudy(freePosition({...createGame('w',1200),moves:root},root,null),course);
 assert.equal(study.cursor,0);assert.match(openingStep(study,book,new Map())!.text,/challenges e4/);
 assert.match(openingReply(study,book,new Map(),'What is the history of this opening?'),/Anand.*1995/);
 assert.match(openingReply(study,book,new Map(),'Why 3.Nc3?'),/develops the knight.*attacks the queen/);
 study={...study,cursor:5};assert.match(openingStep(study,book,new Map())!.text,/develops the knight.*attacks the queen/);
 const gambit=startOpeningStudy(study,course,'gambit',4),note=openingStep(gambit,book,new Map())!;assert.match(note.name,/Blackburne-Kloosterboer/);assert.match(note.text,/offers another pawn/);
 assert.deepEqual(closeLineStudy(gambit).moves,root);
});
test('opening study links expose named routes, and full study controls replace the options menu',()=>{
 const course=openingCourse(['e4','d5','exd5','Qxd5'],book)!,background=renderToStaticMarkup(createElement(OpeningBackground,{course,onOpen:noop}));
 assert.match(background,/Learn more about the Scandinavian Defense/);assert.match(background,/opening-study-main/);assert.match(background,/opening-route-links/);assert.match(background,/Blackburne-Kloosterboer Gambit/);
 const discussion=parseProposals('Nxe5 or dxe5',root)!,choices=proposedChoices(discussion,new Map()),state=startLineStudy(freePosition({...createGame('w',1200),moves:root},root,null),choices,choices[0].move);
 const markup=renderToStaticMarkup(createElement(LineExplorer,{lines:state.variations!,activeLine:state.activeVariation!,ply:state.cursor,start:root.length,status:'Checking',explanation:studyOverview(state),notes:studyNotes(state,new Map()),loading:true,terminal:false,onSelect:noop,onBack:noop,onNext:noop,onExtend:noop,onRetry:noop,onClose:noop}));
 assert.match(markup,/Back to analysis/);assert.match(markup,/Let’s look at/);assert.match(markup,/recapture|central pawn/);assert.doesNotMatch(markup,/Your idea:|Your move|Analysis options|Back to hints/);
});
test('candidate disclosure includes scores only after request and line questions use the study position',()=>{
 const initial=freePosition({...createGame('w',1200),moves:root},root,null);assert.equal(initial.learning?.showScores,false);assert.equal(changeLearning(analysisKey(root),initial.learning,'moves').showScores,true);
 const discussion=parseProposals('Nxe5 or dxe5',root)!,choices=proposedChoices(discussion,new Map()).map((choice,index)=>({...choice,score:index ? '+2.0':'+2.5'}));
 const study=startLineStudy(initial,choices,choices[0].move),reply=studyReply(study,new Map(),new Map(),'Why is one candidate better than the other?');
 assert.equal(candidateQuestion(study,'Why Nxe5?'),true,'a question about the chosen candidate must not become a proposal for Black to recapture');
 assert.equal(candidateQuestion(study,'Why was 7...Nxe5 played?'),false);assert.equal(candidateQuestion(study,'I am thinking of dxe5 instead'),false);
 assert.match(studyReply(study,new Map(),new Map(),'Why Nxe5?'),/Let’s look at Nxe5.*\+2\.5/);
 const recapture=[...root,'Nxe5','Nxe5'];
 assert.equal(studyCandidateReference(study,[...root,'Nxe5']),true);assert.equal(studyCandidateReference(study,recapture),false);
 const afterReply={...study,moves:recapture,cursor:recapture.length,variations:study.variations!.map((line,index)=>index===0 ? {...line,moves:recapture}:line)};
 assert.match(studyReply(afterReply,new Map(),new Map(),'Why Nxe5?'),/Let’s look at Nxe5.*\+2\.5/,'a repeated SAN in the reply must not steal a named-candidate question');
 assert.match(reply,/Nxe5.*\+2\.5/);assert.match(reply,/dxe5.*\+2\.0/);assert.doesNotMatch(reply,/can’t find|Which move number/);assert.equal(closeLineStudy(study).learning?.showScores,false);
});
