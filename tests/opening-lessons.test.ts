import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {validateOpeningExamples} from '../src/openingExamples';import {validateBook} from '../src/openings';import {openingLessons} from '../src/openingLessons';import {openingCourse,startOpeningStudy,extendOpeningStudy,openingStep,openingReply,wantsMoreOpeningMoves} from '../src/openingCourses';import {createGame,replay} from '../src/game';import {freePosition} from '../src/exploration';import {startOpeningGame,returnToOpening,returnFromOpeningGameToAnalysis,gameStudyReply} from '../src/openingGameStudy';import {closeLineStudy} from '../src/lineStudy';import {studyConversation,inStudyConversation} from '../src/studyConversation';import {analysisKey,annotateMove,type MoveAssessment} from '../src/analysis';import {criticalMoment} from '../src/criticalMoments';import {seedStudyAssessments,createAnalysisCache} from '../src/analysisQueue';import {OpeningBackground} from '../src/OpeningBackground';import {OpeningPositionContext,currentOpeningRoute} from '../src/openingContext';import {PositionCoachPanel} from '../src/PositionCoachPanel';import {positionBrief} from '../src/positionCoach';import {positionStory} from '../src/positionStory';import {OpeningStudyPanel} from '../src/OpeningStudyPanel';import {OpeningGameStudyPanel} from '../src/OpeningGameStudyPanel';
const examples=validateOpeningExamples(JSON.parse(readFileSync(new URL('../public/opening-examples.json',import.meta.url),'utf8'))),book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8'))),noop=()=>{};
function lesson(){const game={...createGame('w',1200),moves:['e4','d5','exd5','Qxd5']},root=freePosition(game,game.moves,null),course=openingCourse(game.moves,book,undefined,examples)!;return {game,root,course,study:startOpeningStudy(root,course)};}
test('every reviewed named route has an attributed legal game matching its exact opening position',()=>{
 assert.equal(examples.routes.length,33);assert.ok(examples.games.length>=30);
 for(const ref of examples.routes){const game=examples.games.find(g=>g.id===ref.gameId)!;assert.equal(replay(ref.anchor).fen().split(' ').slice(0,4).join(' '),replay(game.moves.slice(0,ref.gamePly)).fen().split(' ').slice(0,4).join(' '));assert.ok(ref.line.length>=20);assert.match(game.source,/^https:\/\/lichess.org\/[A-Za-z0-9]{8}$/);}
 for(const family of openingLessons){const course=openingCourse(family.anchor,book,undefined,examples)!;for(const route of course.routes.filter(r=>r.id!=='game'))assert.ok(route.examples?.length,`${family.name}/${route.id}`);}
 assert.ok(examples.games.some(g=>g.evidence.some(e=>annotateMove(e)?.kind==='blunder')));
});
test('example validation rejects source, move-order and stale-evidence substitution',()=>{
 const copy=()=>structuredClone(examples);let bad=copy();bad.games[0].source='https://example.org/fake';assert.throws(()=>validateOpeningExamples(bad));bad=copy();bad.routes[0].gameId=bad.games.at(-1)!.id;assert.throws(()=>validateOpeningExamples(bad));bad=copy();const evidence=bad.games.find(g=>g.evidence.length)!.evidence[0];evidence.key='e4';assert.throws(()=>validateOpeningExamples(bad));
});
test('opening study begins before move one, offers ten full moves and continues the attributed legal reference',()=>{
 const {game,root,course,study}=lesson(),saved=JSON.stringify(game);assert.equal(study.cursor,0);assert.equal(study.moves.length,10);assert.match(openingStep(study,book,new Map())!.history!.text,/1995/);
 for(const route of course.routes.filter(r=>r.id!=='game')){let selected=startOpeningStudy(root,course,route.id);selected=extendOpeningStudy(selected);assert.equal(selected.moves.length,20);for(let ply=1;ply<=20;ply++)assert.ok(openingStep({...selected,cursor:ply},book,new Map())!.text.length>45);const more=extendOpeningStudy(selected);assert.equal(more.moves.length,Math.min(40,route.moves.length));assert.deepEqual(closeLineStudy(more).moves,root.moves);}
 assert.equal(JSON.stringify(game),saved);assert.equal(wantsMoreOpeningMoves('Can we see ten more moves in this variation?'),true);assert.equal(wantsMoreOpeningMoves('Why was that move bad?'),false);assert.equal(wantsMoreOpeningMoves('Explain the next move'),false);
});
test('each named variation explains both sides and its practical cautions',()=>{
 const {course,root}=lesson();for(const route of course.routes.filter(r=>r.id!=='game')){assert.ok(route.plan!.white.length>60);assert.ok(route.plan!.black.length>60);assert.ok(route.plan!.watch.length>60);const study=startOpeningStudy(root,course,route.id);assert.match(openingReply(study,book,new Map(),'What are the main ideas and risks?'),/White’s plan:.*Black’s plan:.*Watch for:/);}
 const gambit=course.routes.find(r=>r.id==='gambit')!;assert.match(gambit.plan!.watch,/risky practical choice for Black.*not a forced advantage/);
});
test('example-game conversation is isolated and each return restores the exact source study or analysis',()=>{
 const {root,course,study}=lesson(),extended={...extendOpeningStudy(study),cursor:8},route=course.routes[0],example=route.examples![0],game=startOpeningGame(extended,example,route);
 assert.equal(game.cursor,0);assert.equal(game.editable,false);assert.notEqual(studyConversation(game),studyConversation(extended));assert.equal(inStudyConversation({sessionId:extended.id,studyId:studyConversation(extended)},game),false);
 const back=returnToOpening({...game,cursor:20});assert.equal(back.cursor,8);assert.deepEqual(back.moves,extended.moves);assert.equal(back.lineStudy!.id,extended.lineStudy!.id);assert.deepEqual(returnFromOpeningGameToAnalysis(game).moves,root.moves);
});
test('source-game questions use the selected game and expose only qualified teaching mistakes',()=>{
 const {course,study}=lesson(),route=course.routes[0],example=route.examples![0],game=startOpeningGame(study,example,route),evidence=new Map(example.evidence.map(e=>[e.key,e]));
 assert.match(gameStudyReply(game,[],evidence,'What opening plan is this?'),/Scandinavian Defense.*White’s plan/);const reply=gameStudyReply(game,[],evidence,'Where are the critical mistakes?');assert.doesNotMatch(reply,/You played|Practice computer|Coaching you as/);assert.ok(reply.length>40);
 const selected=example.evidence[0];assert.ok(selected);assert.match(gameStudyReply(game,selected.key.split(' '),evidence,'Why was that move a mistake?'),/allows|leaves|misses|lets/);
});
test('public cached assessments cannot seed a different game or promote shallow evidence',()=>{
 const game=examples.games.find(g=>g.evidence.length)!,cache=createAnalysisCache();seedStudyAssessments(cache,game.moves,game.evidence);assert.equal(cache.assessments.size,game.evidence.length);const other=createAnalysisCache();seedStudyAssessments(other,['a4','h5'],game.evidence);assert.equal(other.assessments.size,0);seedStudyAssessments(other,game.moves,game.evidence.map(e=>({...e,best:{...e.best,depth:15}})));assert.equal(other.assessments.size,0);
});
// Synthetic geometry with quiet extra moves. No private report PGN is committed.
function centralComparison():{moves:string[];assessment:MoveAssessment}{const before=['h3','a6','e4','d5','exd5','c6','dxc6','Qc7','cxb7','Bxb7','Nf3','Nc6','d4'],moves=[...before,'e5'],b=replay(before),after=replay(moves);const best={depth:20,move:'g8f6',pv:['g8f6'],score:{kind:'cp' as const,value:240}},played={depth:20,move:'e7e5',pv:['e7e5','f3e5','c6e5','d4e5'],score:{kind:'cp' as const,value:380}};return {moves,assessment:{key:analysisKey(moves),beforeFen:b.fen(),afterFen:after.fen(),mover:'b',move:'e7e5',best:{key:analysisKey(before),fen:b.fen(),depth:20,terminal:false,lines:[best]},played}};}
test('a major central push receives a concrete development/space explanation, never a claim of a permanently won pawn',()=>{
 const {moves,assessment}=centralComparison(),moment=criticalMoment(moves,assessment)!;assert.match(moment.lead,/exchange in the center.*knight on g8/);assert.match(moment.details.join(' '),/e5.*pawn.*controls f6/);assert.doesNotMatch(moment.lead,/score drop|don’t.*explanation/);assert.equal(criticalMoment(moves,{...assessment,key:'stale'}),null);assert.equal(criticalMoment(moves,{...assessment,played:{...assessment.played,score:{kind:'cp',value:250}}}),null);assert.match(moment.comparison,/depth 20/);const c=openingCourse(moves,book,undefined,examples)!,s=startOpeningStudy(freePosition({...createGame('w',1200),moves},moves,null),c,'game',moves.length);assert.match(openingStep(s,book,new Map([[assessment.key,assessment]]))!.text,/knight on g8/);
});
test('opening/game presentation uses a named action, expansion, icon, attribution and unambiguous returns',()=>{
 const {course,study}=lesson(),step=openingStep(study,book,new Map())!,background=renderToStaticMarkup(createElement(OpeningBackground,{course,onOpen:noop}));assert.doesNotMatch(background,/Let’s take a closer look at the opening/);assert.match(background,/Learn more about the Scandinavian Defense/);assert.doesNotMatch(background,/Study from move one|Opening background/);
 const html=renderToStaticMarkup(createElement(OpeningStudyPanel,{state:study,step,onRoute:noop,onSelect:noop,onPrevious:noop,onNext:noop,onMore:noop,onGame:noop,onBack:noop}));assert.match(html,/Show 10 full moves/);assert.match(html,/opening-mark/);assert.match(html,/Study this game/);assert.match(html,/The story of the opening/);
 const route=course.routes[0],game=startOpeningGame(study,route.examples![0],route),gameHtml=renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state:game,assessments:new Map(),onSelect:noop,onOpening:noop,onAnalysis:noop}));assert.match(gameHtml,/Back to opening study/);assert.match(gameHtml,/Back to analysis/);assert.match(gameHtml,/Game source on Lichess/);
});

test('opening exploration is absent from the game position discussion',()=>{
 const moves=['e4','d5','exd5','c6'],course=openingCourse(moves,book,undefined,examples)!,story=positionStory(moves,'w',book)!;
 assert.equal(currentOpeningRoute(course,story)?.id,'gambit');
 const html=renderToStaticMarkup(createElement(PositionCoachPanel,{brief:positionBrief(moves,'w'),story,course,onOpening:noop,onTry:noop,onAsk:noop,onLearning:noop,onRetry:noop}));
 assert.doesNotMatch(html,/opening-position-context|opening-study-links|The c-pawn offer buys development|Let’s take a closer look at the opening|coach-background/);
 assert.match(html,/Scandinavian/);
 assert.equal(renderToStaticMarkup(createElement(OpeningPositionContext,{course,story:{...story,variation:'Unreviewed branch',summary:'Unreviewed branch'}})),'');
});
test('opening history stays on the main route and alternative stories and chat follow the selected variation',()=>{
 for(const family of openingLessons){
  const course=openingCourse(family.anchor,book,undefined,examples)!,game={...createGame('w',1200),moves:family.anchor},source=freePosition(game,game.moves,null),seen=new Set<string>();
  for(const route of course.routes){
   const study=startOpeningStudy(source,course,route.id),step=openingStep(study,book,new Map())!,reply=openingReply(study,book,new Map(),'What is the history of this variation?');
   if(route.id==='main'){assert.equal(step.history!.text,course.history!.text);assert.equal(step.history!.title,'The story of the opening');}
   else{assert.notEqual(step.history?.text,course.history?.text);assert.notEqual(step.text,course.intro);assert.equal(reply,step.history!.text);assert.equal(seen.has(reply),false);seen.add(reply);}
  }
 }
});
