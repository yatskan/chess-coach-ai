import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {openingJourney,positionStory,storyQuestion} from '../src/positionStory';
import {validateBook} from '../src/openings';
import {replay,createGame} from '../src/game';
import {analysisKey,type MoveAssessment} from '../src/analysis';
import {positionBrief,positionReply} from '../src/positionCoach';
import {changeLearning} from '../src/positionLearning';
import {positionGuidance} from '../src/positionHints';
import {PositionCoachPanel} from '../src/PositionCoachPanel';
import {CoachActions} from '../src/CoachActions';
import {freePosition} from '../src/exploration';
import {beginOpeningStudy} from '../src/openingCoach';
import {closeLineStudy} from '../src/lineStudy';
import {coachReply} from '../src/coach';
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
// Synthetic quiet-move variant. No private supplied PGN is recorded in this test.
const path=['e4','d5','exd5','c6','a3','h6','dxc6','Qc7','cxb7','Bxb7','Nf3','Nc6'];
function comparison():MoveAssessment {
 const prefix=path.slice(0,7),board=replay(prefix),played=board.move('Qc7'),bestBoard=replay(prefix),bestMove=bestBoard.move('Nxc6');
 return {key:analysisKey(path.slice(0,8)),beforeFen:played.before,afterFen:played.after,mover:'b',move:played.lan,best:{key:analysisKey(prefix),fen:played.before,depth:20,terminal:false,lines:[{depth:20,move:bestMove.lan,pv:[bestMove.lan],score:{kind:'cp',value:80}}]},played:{depth:20,move:played.lan,pv:[played.lan],score:{kind:'cp',value:240}}};
}
const noop=()=>{};
test('opening history survives a departure without turning the later position into a book claim',()=>{
 const journey=openingJourney(path,book)!;assert.equal(journey.family,'Scandinavian Defense');assert.match(journey.name,/Blackburne-Kloosterboer/);assert.equal(journey.namedPly,4);assert.equal(journey.departure,5);
 const story=positionStory(path,'w',book)!;assert.match(story.summary,/Scandinavian Defense.*2\.\.\.c6.*Gambit/);assert.match(story.turningPoint!,/4\.\.\.Qc7.*pawn on c6.*pawn on b7/);assert.equal(story.verifiedError,false);assert.doesNotMatch(story.turningPoint!,/mistake|important slip/);
 assert.match(story.details.join(' '),/Qxd5.*Nf6.*Nxc6/);
 assert.equal(positionStory(path,'w',null),null);
 const longReference=book.paths!.find(line=>line.length>28)!;
 const board=replay(longReference.slice(0,28));
 assert.ok(positionStory(board.history(),'w',book),'the historical opening is not dropped just because play passed move twelve');
});
test('a historical error needs matched evidence and actual missed recovery, not a book departure or score alone',()=>{
 const evidence=comparison(),key=evidence.key;
 const story=positionStory(path,'w',book,new Map([[key,evidence]]))!;assert.equal(story.verifiedError,true);assert.match(story.turningPoint!,/4\.\.\.Qc7 was the important slip.*passed up recovering.*c6.*b7/);
 for(const bad of [{...evidence,afterFen:'stale'},{...evidence,best:{...evidence.best,depth:15}},{...evidence,key:'another history'}])assert.equal(positionStory(path,'w',book,new Map([[key,bad]]))!.verifiedError,false);
 const knownGambit=positionStory(path.slice(0,4),'w',book)!;assert.equal(knownGambit.turningPoint,undefined);assert.equal(knownGambit.verifiedError,false);
 const best={...evidence,best:{...evidence.best,lines:[{...evidence.best.lines[0],score:{kind:'cp' as const,value:230}}]}};
 assert.equal(positionStory(path,'w',book,new Map([[key,best]]))!.verifiedError,false);
});
test('material and development guidance progresses to new concrete hints without exposing candidate moves',()=>{
 const texts=[0,1,2].map(step=>positionGuidance(path,step).notes.join(' '));assert.equal(new Set(texts).size,3);
 assert.match(texts[0],/two extra pawns.*bishops.*c1 and f1/);assert.match(texts[1],/pawn on d2.*bishop on c1/);assert.match(texts[2],/which legal advance.*central space/);
 const plan=positionReply(path,'w',undefined,'What are some good plans for White?');
 assert.equal((plan.match(/two extra pawns|extra material/g) ?? []).length,1);
 assert.doesNotMatch(plan,/get your king safe|use the extra pawns safely/);
 assert.doesNotMatch(texts.join(' '),/\bd4\b|\bNc3\b|\bBb5\b|2\.4/);
 assert.equal(positionGuidance(path,0).hintAvailable,true);assert.equal(positionGuidance(path,2).hintAvailable,false);
 const repeated=['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','b5','Bb3','d6'];
 const level=positionGuidance(repeated,2);assert.equal(typeof level.hintAvailable,'boolean');
});
test('compact analysis has a warm entry, one question, no duplicate opening disclosure, and stable hint action',()=>{
 const brief=positionBrief(path,'w'),story=positionStory(path,'w',book)!;
 const html=renderToStaticMarkup(createElement(PositionCoachPanel,{brief,story,onTry:noop,onAsk:noop,onLearning:noop,onRetry:noop}));
 assert.match(html,/Let’s take a look together/);assert.doesNotMatch(html,/Coaching you as White|Your turn as White|Which pieces could support|position-questions|Find an idea, then/);
 assert.equal((html.match(/coach-focus-question/g) ?? []).length,1);assert.doesNotMatch(html,/Let’s take a closer look at the opening|coach-background/);
 assert.match(html,/>A hint<\/button>/);assert.match(html,/Show candidate moves/);assert.doesNotMatch(html,/Checking the position/);
 const actions=renderToStaticMarkup(createElement(CoachActions,{hintStep:2,hintAvailable:false,showMoves:false,showScores:false,onHint:noop,onMoves:noop,onScores:noop,onConceal:noop}));
 assert.match(actions,/disabled=""[^>]*>Hints shown/);assert.match(actions,/You can suggest a move or explore the candidate lines/);
 const revealed=renderToStaticMarkup(createElement(CoachActions,{hintStep:1,hintAvailable:true,showMoves:true,showScores:false,onHint:noop,onMoves:noop,onScores:noop,onConceal:noop}));
 assert.doesNotMatch(revealed,/Analysis options|Show evaluations|Hide answers/);assert.doesNotMatch(revealed,/Another hint|Show candidate moves/);
});
test('Analyze is a fresh conversation; a reference example restores the exact original analysis position',()=>{
 const game={...createGame('w',1200),moves:path},saved=JSON.stringify(game),state=freePosition(game,path,null);assert.equal(state.attempt,undefined);
 const topic=positionStory(path,'w',book)!.example!,study=beginOpeningStudy(state,topic);
 assert.ok(study.lineStudy);assert.equal(study.lineStudy?.learner,'w');assert.deepEqual(study.lineStudy?.returnPath,path);
 assert.deepEqual(closeLineStudy(study).moves,path);assert.equal(JSON.stringify(game),saved);
});
test('opening-story questions use the full current history and keep explicit historical moves separate',()=>{
 assert.equal(storyQuestion('Where did Black go wrong?'),true);assert.equal(storyQuestion('What are the usual lines in this opening?'),true);
 assert.equal(storyQuestion('Why was 4...Qc7 a mistake?'),false);assert.equal(storyQuestion('What was Black’s last move?'),false);
 const story=positionStory(path,'w',book,new Map([[comparison().key,comparison()]]))!;
 const reply=coachReply({moves:path,human:'w',book,story,intent:'position'},'Where did Black go wrong?');assert.match(reply,/Scandinavian Defense.*Qc7/s);assert.match(reply,/Qxd5/);assert.doesNotMatch(reply,/d4|\+2\.4/);
 const disclosed=changeLearning(analysisKey(path),undefined,'moves');assert.equal(positionBrief(path,'w',undefined,undefined,disclosed).showScores,true);
});
