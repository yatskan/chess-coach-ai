import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createElement} from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {validateOpeningExamples} from '../src/openingExamples';import {validateBook} from '../src/openings';import {analysisKey,annotateMove,type MoveAssessment} from '../src/analysis';import {createGame,replay} from '../src/game';import {freePosition} from '../src/exploration';import {openingCourse,startOpeningStudy,openingStep,openingReply} from '../src/openingCourses';import {startOpeningGame,gameStudyNote,gameStudyReply,gameLearningMoment} from '../src/openingGameStudy';import {moveErrorText,moveErrorMoment} from '../src/moveExplanation';import {criticalMoment} from '../src/criticalMoments';import {inspectTactic,tacticLead} from '../src/tacticalEvidence';import {OpeningGameStudyPanel} from '../src/OpeningGameStudyPanel';import {MoveSummary} from '../src/MoveSummary';import {AnalysisControls} from '../src/AnalysisControls';import {studyNotes,studyReply} from '../src/studyCommentary';
const examples=validateOpeningExamples(JSON.parse(readFileSync(new URL('../public/opening-examples.json',import.meta.url),'utf8'))),book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8'))),noop=()=>{};
import {recordedErrorLines,recordedErrorReply} from '../src/moveExplanation';
import {recordedOpeningCourse} from '../src/openingCourses';
import {closeLineStudy,startRecordedLineStudy} from '../src/lineStudy';
import {recordedReasonTarget,startBrowserGame} from '../src/openingGameStudy';
import {parseBrowserGame} from '../src/browserGames';
import {recordedCandidateLines,recordedPositionContext} from '../src/recordedGameNotes';
import {resolveCoachTarget} from '../src/coachTarget';

test('an explored rook move explains the cost of the retreat and gives a different follow-up',()=>{
 const root='d4 d5 c4 e6 cxd5 exd5 Nc3 Bb4 Nf3 Ne7 Bf4 O-O e3 c5 dxc5 Bxc5 Bd3 a6 O-O Qb6 Qc2 Qa7 Rfd1 d4 Nxd4 Ng6 Nb3 Nh4 Bg3 Nf5 Bh4 Nh6 Be4 Ng4'.split(' ');
 const played=replay(root),better=replay(root),path=[...root,'Rd7'];
 const pv=['Rd7','Nf6','Rdd1','h5'].map(san=>played.move(san).lan);
 const alternative=['Rac1','Nf6'].map(san=>better.move(san).lan),beforeFen=replay(root).fen();
 const assessment:MoveAssessment={key:analysisKey(path),beforeFen,afterFen:replay(path).fen(),mover:'w',move:pv[0],
  played:{move:pv[0],pv,depth:20,score:{kind:'cp',value:-280}},
  best:{key:analysisKey(root),fen:beforeFen,depth:20,terminal:false,lines:[{move:alternative[0],pv:alternative,depth:20,score:{kind:'cp',value:0}}]}};
 const reviews=new Map([[assessment.key,assessment]]);
 const state=freePosition(createGame('w',1200),[...path,'Nf6'],null);
 state.cursor=path.length;
 assert.deepEqual(recordedReasonTarget('Why was this move a blunder?',state,path)?.moves,path);
 assert.deepEqual(recordedReasonTarget('I am asking why White’s move 18 **Rd7??** was a blunder',state,path)?.moves,path);
 state.cursor++;
 assert.deepEqual(recordedReasonTarget('I still don’t get it. Why?',state,path,path)?.moves,path);
 assert.equal(recordedReasonTarget('What are Black’s plans in this position?',state,path,path),undefined);
 const first=recordedErrorReply(path,reviews,[],{more:false,hint:false,imported:true})!;
 assert.match(first,/Nf6 hits it with tempo.*Rdd1 spends another turn.*releases the pin on the b7-pawn.*Rac1 leaves no rook/s);
 const deeper=recordedErrorReply(path,reviews,[],{more:true,hint:false,imported:true,previousAnswer:first});
 assert.match(deeper!,/h5.*knight on f6 supports the pawn/);
 assert.notEqual(first,deeper);
});

test('recorded-game follow-ups explain the cost of a wing push and add a different legal example',()=>{
 const recorded=parseBrowserGame('1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 a6 5.Be2 Nf6 6.O-O b5 7.c3 *','example');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),recorded);
 const path=study.moves.slice(0,12),before=path.slice(0,-1),best=replay(before),after=replay(before);
 const pv=['b5','a4','b4'].map(san=>after.move(san).lan),preferred=['e5','Nf3'].map(san=>best.move(san).lan);
 const a:MoveAssessment={key:analysisKey(path),beforeFen:replay(before).fen(),afterFen:replay(path).fen(),mover:'b',move:pv[0],
  best:{key:analysisKey(before),fen:replay(before).fen(),depth:20,terminal:false,lines:[
   {move:preferred[0],pv:preferred,depth:20,score:{kind:'cp',value:60}}]},
  played:{move:pv[0],pv,depth:20,score:{kind:'cp',value:190}}};
 const assessments=new Map([[a.key,a]]);
 const initial=gameStudyReply(study,path,assessments,'Why was 6...b5 a mistake?');
 const followUp=gameStudyReply(study,path,assessments,'I still don’t get it. Why?',true);
 assert.match(initial,/7\.a4.*7\.\.\.b4.*second move.*6\.\.\.e5 immediately attacks the knight on d4/);
 assert.match(followUp,/6\.\.\.e5.*Nf3.*bxa4.*Rxa4/);
 assert.notEqual(initial,followUp);
 assert.doesNotMatch(gameStudyReply(study,path,assessments,'Why was this a mistake? Just a hint.'),/7\.a4|6\.\.\.e5/);
 const thin={...a,played:{...a.played,pv:[pv[0]]}};
 assert.match(recordedErrorReply(path,new Map([[a.key,thin]]),[],{more:true,hint:false})!,/Compare 6\.\.\.b5 with 6\.\.\.e5/);
});

test('recorded notation shows book icons, source glyphs and independent grades by exact path',()=>{
 const entry=parseBrowserGame('[White "Pat"]\n[Black "Chris"]\n[WhiteElo "1820"]\n[BlackElo "?"]\n1.e4! (1.d4 $3 d5) e5 $6 2.Nf3 Nc6 3.g4 *','marked');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const moves=entry.game.moves,before=moves.slice(0,-1),root=replay(before),best=replay(before).move('Bb5');
 const played=replay(moves).history({verbose:true}).at(-1)!;
 const review:MoveAssessment={key:analysisKey(moves),mover:'w',move:played.lan,beforeFen:root.fen(),afterFen:played.after,
  best:{key:analysisKey(before),fen:root.fen(),depth:20,terminal:false,lines:[
   {move:best.lan,pv:[best.lan],depth:20,score:{kind:'cp',value:50}}]},
  played:{move:played.lan,pv:[played.lan],depth:20,score:{kind:'cp',value:-400}}};
 assert.equal(entry.sourceAnnotations?.get('e4')?.symbol,'!');
 assert.equal(entry.sourceAnnotations?.get('d4')?.symbol,'!!');
 assert.equal(entry.sourceAnnotations?.get('e4 e5')?.symbol,'?!');
 const html=renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state:study,book,assessments:new Map([[review.key,review]]),
  onSelect:noop,onOpening:noop,onAnalysis:noop,onExplore:noop}));
 assert.match(html,/after 1\.e4[^<]*>e4.*?Recorded Lichess opening line.*?PGN annotation · Good move/);
 assert.match(html,/after 1\.d4[^<]*>d4.*?PGN annotation · Brilliant move/);
 assert.match(html,/after 3\.g4[^<]*>g4<span class="history-annotation blunder"[^>]*>\?\?/);
 assert.match(html,/<h3>Pat \(1820\) – Chris<\/h3>/);
 assert.match(html,/Explore this position.*Recorded game/);
 assert.doesNotMatch(html,/Learning moments/);
});

test('a recorded blunder can explain how blocking your bishop frees a knight to attack the queen',()=>{
 const entry=parseBrowserGame('1.e4 c5 2.d4 cxd4 3.c3 dxc3 4.Nxc3 Nc6 5.Bc4 e6 6.Nf3 Bb4 7.O-O Nge7 8.Qc2 d5 9.Bd3 h6 10.e5 O-O 11.a3 Ba5 12.b4 Bc7 13.Re1 f6 14.exf6 Rxf6 15.Nb5 Bb8 16.Bb2 Rxf3 17.gxf3 a6 18.Bh7+ Kh8 19.Nc3 *','smith-morra');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const moves=entry.game.moves,before=moves.slice(0,-1),root=replay(before);
 const played=['Nc3','Nd4','Qd3','Qd6'].map(san=>root.move(san).lan);
 const alternative=replay(before),best=['Nd4','Nxd4','Bxd4','Bd7'].map(san=>alternative.move(san).lan);
 const assessment:MoveAssessment={key:analysisKey(moves),mover:'w',move:played[0],beforeFen:replay(before).fen(),afterFen:replay(moves).fen(),
  best:{key:analysisKey(before),fen:replay(before).fen(),depth:20,terminal:false,lines:[{move:best[0],pv:best,depth:20,score:{kind:'cp',value:-229}}]},
  played:{move:played[0],pv:played,depth:20,score:{kind:'cp',value:-626}}};
 const evidence=new Map([[assessment.key,assessment]]);
 const moment=moveErrorMoment(moves,evidence);
 assert.equal(moment?.grade,'Blunder');
 assert.match(moment!.lead,/Nc3 blocks White’s bishop on b2.*knight.*queen on c2/);
 assert.match(moment!.details.join(' '),/bishop used to control d4.*19\.\.\.Nd4.*Nd4 keeps the line open.*Nxd4, Bxd4/);
 assert.match(gameStudyReply(study,moves,evidence,'Why was 19.Nc3 a blunder?'),/blocks White’s bishop on b2.*Nxd4, Bxd4/);
 assert.doesNotMatch(gameStudyReply(study,moves,evidence,'Can I get a hint?'),/Nd4|Bxd4/);
 const secondLine=replay(before);
 const queenAttack={...assessment,played:{...assessment.played,pv:['Nc3','Qd6','Na4','Qxh2+'].map(san=>secondLine.move(san).lan)}};
 assert.match(moveErrorMoment(moves,new Map([[assessment.key,queenAttack]]))!.details.join(' '),/19\.\.\.Qd6 20\.Na4 Qxh2\+.*bishop on b8/);
 const incomplete={...assessment,played:{...assessment.played,pv:played.slice(0,1)}};
 assert.doesNotMatch(moveErrorMoment(moves,new Map([[assessment.key,incomplete]]))?.lead ?? '',/blocks White’s bishop/);
});

test('completed recorded games show their result after the move list',()=>{
 for(const result of ['1-0','0-1','1/2-1/2','*']){
  const entry=parseBrowserGame(`1.e4 e5 ${result}`,'result');
  const state=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
  const html=renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state,assessments:new Map(),onSelect:noop,onOpening:noop,onAnalysis:noop}));
  const footer=html.match(/<p class="recorded-game-result">Result <strong>(.*?)<\/strong><\/p>/);
  assert.equal(footer?.[1],result==='*'?undefined:result);
  if(footer)assert.ok(html.indexOf(footer[0])>html.indexOf('Variation position after 1...e5'));
 }
});

test('an imported Open Panov introduces its plans and explains concrete decisions without generic move narration',()=>{
 const entry=parseBrowserGame('[Opening "Caro-Kann Defense: Accelerated Panov Attack, Open Variation"]\n1.e4 c6 2.c4 e5 3.Nf3 d6 4.d4 Nd7 5.Nc3 Ngf6 6.Be2 Be7 7.O-O O-O 8.Be3 Re8 9.Qc2 Qc7 10.h3 Nf8 11.b4 Ng6 12.Rfe1 Bf8 13.a4 exd4 14.Nxd4 Bd7 15.Rab1 d5 16.exd5 cxd5 17.c5 Bxh3 1/2-1/2','panov');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const assessments=new Map();
 const render=(cursor:number)=>renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state:{...study,cursor},assessments,onSelect:noop,onOpening:noop,onAnalysis:noop}));
 const intro=render(0);
 assert.match(intro,/<div class="game-opening"><h4>Caro-Kann Defense: Accelerated Panov Attack, Open Variation<\/h4>/);
 assert.match(intro,/Black answers.*White can develop.*Black can support/);
 assert.match(gameStudyReply(study,[],assessments,'What are the plans in this opening?'),/2\.\.\.e5.*challenge e5/);
 assert.equal(gameStudyNote({...study,cursor:19},assessments),'');
 assert.doesNotMatch(render(19),/class="game-study-note"|pawn advance cannot be taken back/);
 assert.match(gameStudyNote({...study,cursor:21},assessments),/b4 backs the c5 break.*dxc5, bxc5 keeps a pawn on c5/);
 assert.match(gameStudyReply(study,study.moves.slice(0,21),assessments,'Why did White play b4?'),/backs the c5 break/);
 assert.match(gameStudyNote({...study,cursor:30},assessments),/d5 challenges the pawns on c4 and e4/);
 assert.match(gameStudyNote({...study,cursor:34},assessments),/gxh3 opens the g-file.*Rxe3.*fxe3.*Qg3\+/);
});

test('an imported Charousek study reserves automatic position overviews for critical moves',()=>{
 const entry=parseBrowserGame('[Opening "Queen\'s Gambit Declined: Charousek Variation"]\n1.d4 d5 2.c4 e6 3.Nc3 Be7 4.cxd5 exd5 5.Bf4 c6 6.e3 Bf5 7.Bd3 Bxd3 8.Qxd3 Nf6 9.Bg3 O-O *','charousek');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry),assessments=new Map();
 const intro=study.openingGame!.openingNotes!.join(' ');
 assert.match(intro,/3\.\.\.Be7 before \.\.\.Nf6.*c8 bishop.*White can prepare e4.*Black can reinforce d5/);
 const moves=study.moves.slice(0,17),state={...study,cursor:17};
 assert.match(gameStudyNote(state,assessments),/Bg3 pulls White’s bishop back while keeping control of e5/);
 const expected=/White can prepare e4.*f3.*Black’s c6-pawn holds d5.*c5 would challenge d4/;
 assert.match(gameStudyReply(state,moves,assessments,'What are both sides’ plans here?'),expected);
 const render=(grades:ReadonlyMap<string,MoveAssessment>)=>renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state,assessments:grades,onSelect:noop,onOpening:noop,onAnalysis:noop}));
 const html=render(assessments);
 assert.match(html,/game-opening.*Black plays.*Be7.*game-study-note/);
 assert.doesNotMatch(html,/<summary>Opening ideas<\/summary>/);
 assert.match(html,/game-study-note.*Bg3.*control of.*e5/);
 assert.doesNotMatch(html,/aria-label="Position overview"/);
 const before=moves.slice(0,-1),root=replay(before),played=replay(moves).history({verbose:true}).at(-1)!;
 const best=replay(before).move('Nge2').lan;
 const assessment:MoveAssessment={key:analysisKey(moves),beforeFen:root.fen(),afterFen:played.after,mover:'w',move:played.lan,
  best:{key:analysisKey(before),fen:root.fen(),depth:20,terminal:false,lines:[{move:best,pv:[best],depth:20,score:{kind:'cp',value:50}}]},
  played:{move:played.lan,pv:[played.lan],depth:20,score:{kind:'cp',value:-400}}};
 assert.match(render(new Map([[assessment.key,assessment]])),/aria-label="Position overview".*White can prepare.*Black/);
 const course=recordedOpeningCourse(study.openingGame!,book,examples);
 const opening=startOpeningStudy(state,course);
 assert.equal(course.name,"Queen's Gambit Declined: Charousek Variation");
 assert.deepEqual(opening.moves,study.moves.slice(0,10));
 assert.equal(opening.cursor,0);
 assert.equal(opening.openingGame,undefined);
 assert.match(openingStep(opening,book,assessments)!.text,/3\.\.\.Be7/);
 const bookRoutes=course.routes.filter(route=>route.id.startsWith('book-'));
 assert.ok(bookRoutes.length);
 for(const route of bookRoutes){
  assert.deepEqual(route.moves.slice(0,6),study.moves.slice(0,6));
  assert.doesNotThrow(()=>replay(route.moves));
 }
 const reference=course.routes.find(route=>!route.recorded)!;
 assert.ok(reference);
 const returned=closeLineStudy(startOpeningStudy(opening,course,reference.id,3));
 assert.deepEqual({...returned,revision:state.revision},state);
 assert.equal(resolveCoachTarget('Why was that move played?',study.moves,undefined).label,'9...O-O');
 assert.equal(resolveCoachTarget('Why was White’s last move played?',study.moves,undefined).label,'9.Bg3');
});

test('the opening brief follows Lasker transpositions, the Three Knights and the QGD pawn triangle',()=>{
 const examples=[
  ['1.d4 e6 2.c4 d5 3.Nc3 Nf6 4.Nf3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 Ne4 8.Bxe7 Qxe7 *',/Lasker Defense.*Ne4.*Bxe7 Qxe7.*dxc4.*c5/],
  ['1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Nf3 Bd6 5.Bg5 O-O 6.e3 *',/knights on c3 and f3.*bishop on d6.*take on d5 with tempo/],
  ['1.d4 d5 2.c4 e6 3.Nf3 Nf6 4.e3 c6 5.Bd3 Bb4+ 6.Nc3 Bxc3+ 7.bxc3 O-O *',/both flank pawns support d5.*doubled c-pawns.*half-open b-file/],
 ] as const;
 for(const [pgn,expected] of examples){
  const game=parseBrowserGame(pgn,'qgd'),study=startBrowserGame(freePosition(createGame('w',1200),[],null),game);
  assert.match(study.openingGame!.openingNotes!.join(' '),expected);
 }
});

test('an imported Three Knights lesson compares legal replies and advances an opening follow-up',()=>{
 const entry=parseBrowserGame('1.d4 Nf6 2.c4 e6 3.Nf3 d5 4.Nc3 Bd6 5.Bg5 O-O *','knight-order');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const selected={...study,cursor:9};
 const course=recordedOpeningCourse(study.openingGame!,book,examples);
 const state=startOpeningStudy(selected,course), evidence=new Map();
 assert.deepEqual(state.moves,entry.game.moves);
 assert.match(course.plans!.white,/c4-pawn and c3-knight/);
 assert.match(course.plans!.black,/free the c8-bishop/);
 assert.match(openingReply(state,book,evidence,'What is the history?'),/1927 Capablanca–Alekhine/);
 assert.match(openingReply(state,book,evidence,'Which main lines should I explore?'),/Ragozin.*pins Nc3/s);
 assert.match(openingReply(state,book,evidence,'Any example games to review?'),/Goryachkina–Lagno/);
 const question='Can you tell me more about this particular opening?';
 const detail=openingReply(state,book,evidence,question);
 assert.match(detail,/Nxd5 attacks the queen on f6/);
 const followup=openingReply(state,book,evidence,'Tell me more',detail);
 assert.match(followup,/Orthodox Defense/);
 assert.notEqual(followup,detail);
 for(const route of course.routes.slice(1)){
  const reference=startOpeningStudy(state,course,route.id);
  assert.equal(reference.cursor,8);
  for(let ply=1;ply<=route.moves.length;ply++){
   assert.equal(openingStep({...reference,cursor:ply},null,evidence)!.text,route.notes![ply]);
  }
  assert.deepEqual({...closeLineStudy(reference),revision:selected.revision},selected);
 }
 assert.match(openingStep({...state,cursor:9},book,evidence)!.text,/pins the knight on f6/);
});

test('the Maróczy Bind lesson recognizes both Sicilian and flank move orders and explains the legal comparisons',()=>{
 const evidence=new Map();
 const entries=[
  '1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6 5.c4 Bg7 6.Be3 d6 *',
  '1.Nf3 c5 2.c4 Nc6 3.d4 cxd4 4.Nxd4 g6 5.e4 Bg7 6.Be3 d6 *',
  '1.Nf3 c5 2.c4 g6 3.e4 Bg7 4.d4 cxd4 5.Nxd4 Nc6 6.Be3 d6 *',
 ];
 for(const pgn of entries){
  const study=startBrowserGame(freePosition(createGame('w',1200),[],null),parseBrowserGame(pgn,'bind'));
  const course=recordedOpeningCourse(study.openingGame!,null);
  assert.match(course.name,/Accelerated Dragon, Maróczy Bind/);
  assert.match(study.openingGame!.openingNotes!.join(' '),/both pawns in place|Both pawns control d5/);
  assert.match(gameStudyNote({...study,cursor:12},evidence),/half-open d-file/);
  const state=startOpeningStudy(study,course);
  assert.deepEqual(state.moves,study.moves.slice(0,10));
  assert.match(openingReply(state,null,evidence,'What is its history?'),/Swiderski.*1987/);
  assert.match(openingReply(state,null,evidence,'Tell me more'),/two recaptures on d4/);
  assert.match(openingReply(state,null,evidence,'What are the main lines?'),/Classical.*Gurgenidze.*Breyer/s);
  for(const route of course.routes.slice(1)){
   const line=startOpeningStudy(state,course,route.id);
   assert.ok(line.moves.length>line.cursor);
   for(let ply=1;ply<=route.moves.length;ply++)assert.equal(openingStep({...line,cursor:ply},null,evidence)!.text,route.notes![ply]);
  }
 }
 const unrelated=parseBrowserGame('1.c4 e5 2.Nc3 Nf6 3.Nf3 Nc6 4.d4 exd4 5.Nxd4 Bb4 *','english');
 const unrelatedStudy=startBrowserGame(freePosition(createGame('w',1200),[],null),unrelated);
 assert.doesNotMatch(recordedOpeningCourse(unrelatedStudy.openingGame!,null).name,/Maróczy Bind/);
});

test('the Three Knights review explains the central exchange before e3',()=>{
 const entry=parseBrowserGame('1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Nf3 Bd6 5.Bg5 O-O 6.e3 *','three-knights');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const path=study.moves,before=path.slice(0,-1),root=replay(before),alternative=replay(before);
 const best=['cxd5','exd5','Bxf6','Qxf6','Nxd5'].map(san=>alternative.move(san).lan);
 const played=['e3','Be7','Qc2'].map(san=>root.move(san).lan);
 const depth=17,assessment:MoveAssessment={key:analysisKey(path),mover:'w',move:played[0],beforeFen:replay(before).fen(),afterFen:replay(path).fen(),
  best:{key:analysisKey(before),fen:replay(before).fen(),depth,terminal:false,lines:[{move:best[0],pv:best,depth,score:{kind:'cp',value:110}}]},
  played:{move:played[0],pv:played,depth,score:{kind:'cp',value:54}}};
 const state={...study,cursor:path.length};
 assert.match(gameStudyNote(state,new Map([[assessment.key,assessment]])),/cxd5 first.*Nxd5.*queen on f6.*Be7.*bishop/);
 const short={...assessment,best:{...assessment.best,lines:[{...assessment.best.lines[0],pv:best.slice(0,2)}]}};
 const thinEvidence=new Map([[assessment.key,short]]);
 assert.match(gameStudyNote(state,thinEvidence),/reason for this grade still needs a closer look/);
 assert.match(gameStudyReply(state,path,thinEvidence,'Why was 6.e3 an inaccuracy?'),/don’t yet have a clear explanation/);
 assert.match(gameStudyReply(state,path,thinEvidence,'But why?',true),/what the opponent can do next or what the alternative changes/);
 const lines=recordedErrorLines(path,short);
 assert.deepEqual(lines.map(line=>line.moves.slice(before.length)),[['e3','Be7','Qc2'],['cxd5','exd5']]);
 assert.deepEqual(recordedErrorLines(path,{...short,played:{...short.played,pv:[played[0],'a8a1']}}),[]);
});

test('an accepted Smith–Morra study explains the pawn investment and the two-rook threat after Rc8',()=>{
 const entry=parseBrowserGame('1.e4 c5 2.d4 cxd4 3.c3 dxc3 4.Nxc3 Nc6 5.Nf3 e6 6.Bc4 Nf6 7.O-O Be7 8.Re1 O-O 9.e5 Nd5 10.Nxd5 exd5 11.Bxd5 d6 12.Bf4 dxe5 13.Nxe5 Nxe5 14.Bxe5 Bf6 15.Bg3 Be6 16.Bxe6 fxe6 17.Qb3 Kh8 18.Rxe6 b6 19.Rae1 Rc8 *','smith-morra-rooks');
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 assert.match(study.openingGame!.openingNotes!.join(' '),/extra pawn.*open c-file.*half-open d-file.*e5 can drive a knight/);
 const path=study.moves,before=path.slice(0,-1),playedBoard=replay(before),alternative=replay(before);
 const best=['Qd7','Qa3','Rae8','Rxe8','Rxe8'].map(san=>alternative.move(san).lan);
 const played=['Rc8','Rd6','Qe7','Rxe7','Bxe7','Rd1'].map(san=>playedBoard.move(san).lan);
 const depth=20,assessment:MoveAssessment={key:analysisKey(path),mover:'b',move:played[0],beforeFen:replay(before).fen(),afterFen:replay(path).fen(),
  best:{key:analysisKey(before),fen:replay(before).fen(),depth,terminal:false,lines:[{move:best[0],pv:best,depth,score:{kind:'cp',value:142}}]},
  played:{move:played[0],pv:played,depth,score:{kind:'cp',value:763}}};
 const evidence=new Map([[assessment.key,assessment]]);
 const selected={...study,cursor:path.length},reason=/Rd6 attacks the queen on d8.*bishop on g3 guards d6.*Qxd6 Bxd6.*rook on e1.*Qe7.*Rxe7 Bxe7.*Qd7.*rook on e6/;
 assert.match(gameStudyNote(selected,evidence),reason);
 assert.match(gameStudyReply(selected,path,evidence,'Why was 19...Rc8 a blunder?'),reason);
});

test('the Alien Gambit preserves the evaluation and teaches the sacrifice and discovered check',()=>{
 const imported=startBrowserGame(freePosition(createGame('w',1200),[],null),parseBrowserGame(
  '1.e4 c6 2.d4 d5 3.Nd2 dxe4 4.Nxe4 Nf6 5.Ng5 h6 6.Nxf7 Kxf7 7.Nf3 c5 8.Ne5+ Kg8 9.Bc4+ e6 10.O-O Nc6 11.Ng6 Kh7 *','alien'));
 const course=recordedOpeningCourse(imported.openingGame!,null);
 assert.match(course.history!.text,/Volen Dyulgerov/);
 assert.equal(course.routes.length,3);
 const assessment=(length:number,played:string[],better:string[],playedCp:number,bestCp:number):MoveAssessment=>{
  const path=imported.moves.slice(0,length),root=path.slice(0,-1),before=replay(root),playedBoard=replay(root),bestBoard=replay(root);
  const pv=played.map(san=>playedBoard.move(san).lan),bestPv=better.map(san=>bestBoard.move(san).lan);
  return {key:analysisKey(path),beforeFen:before.fen(),afterFen:replay(path).fen(),mover:before.turn(),move:pv[0],
   best:{key:analysisKey(root),fen:before.fen(),depth:20,terminal:false,lines:[{move:bestPv[0],pv:bestPv,depth:20,score:{kind:'cp',value:bestCp}}]},
   played:{move:pv[0],pv,depth:20,score:{kind:'cp',value:playedCp}}};
 };
 const gambit=assessment(11,['Nxf7','Kxf7','Nf3','c5'],['N5f3','c5'],-259,-10);
 const slips=[
  assessment(22,['Kh7','Bd3','Kg8','dxc5','Bxc5'],['Qe8','Nxf8','Qxf8'],-135,-361),
  assessment(22,['Kh7','Qd3','Kg8','dxc5','Qxd3','Bxd3'],['Qe8','Nxf8','Qxf8'],-135,-361),
 ];
 const sacrificialPly={...imported,cursor:11};
 const moment=gameLearningMoment(sacrificialPly,new Map([[gambit.key,gambit]]))!;
 assert.equal(moment.grade,'Blunder');
 assert.match(moment.lead,/defining sacrifice.*draw the king out/);
 for(const slip of slips){
  const checked=new Map([[slip.key,slip]]);
  const detail=gameStudyReply(imported,imported.moves,checked,'Why was 11...Kh7 a blunder?');
  assert.match(detail,/discovered-check.*knight on g6.*steps off the diagonal.*Qe8.*attacks the knight on g6/);
  assert.equal(recordedErrorLines(imported.moves,slip).length,2);
 }
});

test('a recorded position can show a continuation for both colors only from matched legal evidence',()=>{
 const moves=['e4','e5','Nf3'],board=replay(moves),fen=board.fen();
 const pv=['Nc6','Bc4','Bc5'].map(san=>board.move(san).lan);
 const observation={key:analysisKey(moves),fen,depth:16,terminal:false,lines:[{move:pv[0],pv,depth:16,score:{kind:'cp' as const,value:20}}]};
 const context=recordedPositionContext(moves,observation);
 assert.equal(context.length,1);
 assert.match(context[0],/2\.\.\.Nc6 3\.Bc4 Bc5.*Nc6 develops.*Bc4 develops/);
 assert.doesNotMatch(context[0],/(?:White|Black)’s idea/);
 assert.deepEqual(recordedPositionContext(moves,{...observation,fen:board.fen()}),[]);
 const illegal={...observation,lines:[{...observation.lines[0],pv:[pv[0],'h8h1']}]};
 assert.deepEqual(recordedPositionContext(moves,illegal),[]);
});

test('the imported Marshall Gambit explains castling order and gives two legal continuations to step through',()=>{
 const entry=parseBrowserGame('1.d4 d5 2.c4 e6 3.Nc3 c6 4.e4 Nf6 5.e5 Nfd7 6.cxd5 exd5 7.Nf3 Be7 8.Be3 b6 9.Bd3 Nf8 10.Rc1 Ne6 11.O-O *','marshall');
 const path=entry.game.moves,before=path.slice(0,-1),board=replay(path),root=replay(before);
 const best=['h4','h6','O-O','Na6','h5'].map(san=>root.move(san).lan);
 const variant=['O-O','Bb1','g6','h3'].map(san=>board.move(san).lan);
 const alternativeBoard=replay(path),alternative=['Ba6','Ne1','O-O','f4'].map(san=>alternativeBoard.move(san).lan);
 const original=replay(path).history({verbose:true}).at(-1)!;
 const score=(value:number)=>({kind:'cp' as const,value});
 const depth=20,played=[original.lan,...variant];
 const assessment:MoveAssessment={key:analysisKey(path),mover:'w',move:played[0],beforeFen:original.before,afterFen:original.after,
  best:{key:analysisKey(before),fen:original.before,depth,terminal:false,lines:[{move:best[0],pv:best,depth,score:score(241)}]},
  played:{move:played[0],pv:played,depth,score:score(121)}};
 const study=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const selected={...study,cursor:path.length};
 assert.match(gameStudyNote(selected,new Map([[assessment.key,assessment]])),/h4 first.*Bxh7\+.*Ng5\+.*hxg5\+ opens the h-file/);
 assert.match(recordedPositionContext(path).join(' '),/d4-pawn supports e5.*c5.*bishop on d3 points at h7/);
 const observation={key:analysisKey(path),fen:original.after,depth,terminal:false,lines:[
  {move:variant[0],pv:variant,depth,score:score(121)},{move:alternative[0],pv:alternative,depth,score:score(133)},
 ]};
 const lines=recordedCandidateLines(path,observation);
 assert.equal(lines.length,2);
 assert.match(lines[1].idea!,/Ba6 attacks the bishop on d3.*aiming at h7/);
 const free={...selected,editable:true,openingGame:undefined,studyReturn:selected};
 const viewing=startRecordedLineStudy(free,lines,{lineId:lines[1].id,ply:path.length+3});
 assert.deepEqual(viewing.moves.slice(0,viewing.cursor),[...path,'Ba6','Ne1','O-O']);
 assert.deepEqual({...closeLineStudy(viewing),revision:free.revision},free);
 assert.deepEqual(recordedCandidateLines(path,{...observation,fen:board.fen()}),[]);
});

test('the imported English Attack teaches each recorded opening move and offers three named branches',()=>{
 const entry=parseBrowserGame('1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 6.f3 e5 7.Nb3 Be7 8.Be3 O-O 9.Qd2 Be6 10.h4 Nbd7 *','english');
 const imported=startBrowserGame(freePosition(createGame('w',1200),[],null),entry);
 const course=recordedOpeningCourse(imported.openingGame!,book,examples);
 assert.match(course.name,/Najdorf Variation, English Attack/);
 assert.equal(course.modelGames?.[0].game.id,'BTVJpaP6');
 assert.match(course.readingGames?.[0].title ?? '',/Svidler–Karjakin/);
 assert.deepEqual(course.routes.slice(1).map(route=>route.id),['english-e5','english-e6','english-ng4']);
 for(const route of course.routes){
  replay(route.moves);
  for(let ply=1;ply<=route.moves.length;ply++)assert.ok(route.notes?.[ply],`${route.id}, ply ${ply}`);
 }
 const start=startOpeningStudy(imported,course,'recorded-opening',10);
 assert.match(openingStep(start,book,new Map())!.text,/a6 controls b5 and supports/);
 assert.match(openingReply(start,book,new Map(),'Why 6.f3?'),/defends e4 and controls g4/);
 assert.match(openingReply(start,book,new Map(),'What are the main lines?'),/Fight for d5.*Scheveningen setup.*Challenge the bishop/s);
 assert.match(openingReply(start,book,new Map(),'What is the history of this opening?'),/John Nunn.*Nigel Short.*Murray Chandler/);
 assert.match(openingReply(start,book,new Map(),'What are some notable games to review?'),/Carlsen.*Ding.*Svidler–Karjakin/s);
});

function leko(){const game=examples.games.find(g=>g.id==='pVFMabJd')!,ref=examples.routes.find(r=>r.gameId===game.id)!,root=freePosition({...createGame('w',1200),moves:ref.anchor},ref.anchor,null),course=openingCourse(ref.anchor,book,undefined,examples)!,route=course.routes.find(r=>r.id===ref.id)!,opening=startOpeningStudy(root,course,route.id),study=startOpeningGame(opening,game,route),assessments=new Map(game.evidence.map(a=>[a.key,a]));return {game,course,route,study,assessments};}
test('public Leko-Morozevich inaccuracies and blunder have grade-consistent causal notes in panel and chat',()=>{
 const {game,study,assessments}=leko();
 for(const [ply,kind,reason]of [[14,'inaccuracy',/bishop pair.*h3.*e6/],[21,'inaccuracy',/central push c4.*knight on d5/],[72,'blunder',/queen trade.*Qe4.*Qd6.*bishop/]] as const){
  const path=game.moves.slice(0,ply),a=assessments.get(analysisKey(path))!;assert.equal(annotateMove(a)!.kind,kind);const selected={...study,cursor:ply},moment=gameLearningMoment(selected,assessments)!;assert.ok(moment);assert.match(moment.lead,reason);
  assert.match(gameStudyNote(selected,assessments),reason);assert.match(gameStudyReply(selected,path,assessments,'Why was this move inaccurate?'),reason);assert.match(gameStudyReply(selected,path,assessments,'Explain the idea of this move'),reason);
  const html=renderToStaticMarkup(createElement(OpeningGameStudyPanel,{state:selected,assessments,onSelect:noop,onOpening:noop,onAnalysis:noop}));assert.match(html.replace(/<[^>]+>/g,''),reason);assert.match(html,new RegExp(kind==='blunder'?'Blunder':'Inaccuracy'));assert.doesNotMatch(html,/developing move is useful|target for developing pieces|wins material for White/);
  if(ply<30)assert.ok(moment.loss<120,'already-graded inaccuracies do not need an extra 1.2-pawn loss');
 }
});
test('equal bishop-for-knight exchanges do not become a won-bishop explanation on the final recapture',()=>{
 const {game}=leko(),facts=inspectTactic(game.evidence[0])!;assert.equal(facts.consequences?.capture,undefined);assert.doesNotMatch(tacticLead(facts)??'',/wins material|capture that wins/);
 const board=replay(game.moves.slice(0,14));for(const move of ['h3','Bxf3','Bxf3'])board.move(move);assert.equal(board.board().flat().filter(p=>p?.color==='w'&&p.type==='b').length,2);assert.equal(board.board().flat().filter(p=>p?.color==='b'&&p.type==='b').length,1);
});
test('the opening explanations match the actual central support, bishop pair and pawn-break geometry',()=>{
 const {game}=leko(),before=replay(game.moves.slice(0,13));assert.equal(before.get('e2')?.type,'b');before.move('e6');assert.ok(before.attackers('d5','b').includes('e6'));
 const pressure=replay(game.moves.slice(0,14));pressure.move('Qb3');for(const square of ['d5','b7'] as const)assert.ok(pressure.attackers(square,'w').includes('b3'));
 const central=replay(game.moves.slice(0,20));central.move('c4');assert.equal(central.get('c3'),undefined);assert.ok(central.attackers('d5','w').includes('c4'));assert.ok(central.moves().includes('Nf6'));
});
test('Qd6 saves the attacked bishop and attacks two pawns; the stronger check offers a legal queen trade',()=>{
 const {game}=leko(),board=replay(game.moves.slice(0,72));board.move('Qd6');assert.ok(board.attackers('e7','w').includes('d6'));for(const sq of ['c6','g6'] as const){assert.equal(board.get(sq)?.type,'p');assert.ok(board.attackers(sq,'w').includes('d6'));}
 const before=replay(game.moves.slice(0,71));before.move('Qe4+');assert.equal(before.isCheck(),true);before.move('Qxe4');before.move('dxe4');assert.equal(before.board().flat().filter(p=>p?.type==='q').length,0);
});
test('all study descriptions suppress ordinary-purpose praise for a matched error even without a reviewed cause',()=>{
 const {game}=leko(),a=game.evidence[1],path=game.moves.slice(0,21),assessments=new Map([[a.key,a]]);assert.equal(criticalMoment(path,a),null);assert.match(moveErrorText(path,assessments)!,/Inaccuracy.*explanation not yet verified.*c4/);
 const course=openingCourse(path,book)!,root=freePosition({...createGame('w',1200),moves:path},path,null),study=startOpeningStudy(root,course,'game',path.length);assert.match(openingStep(study,book,assessments)!.text,/Inaccuracy/);assert.match(openingReply(study,book,assessments,'Why was this move wrong?'),/Inaccuracy/);assert.match(openingReply(study,book,assessments,'Was this move bad?'),/Inaccuracy/);
 const candidates={...root,lineStudy:{id:'fixture',kind:'candidates' as const,root:path.slice(0,-1),learner:'w' as const},variations:[{id:'recorded',label:'Recorded continuation',moves:path,start:20,role:'variation' as const}],activeVariation:'recorded'};
 assert.match(studyNotes(candidates,new Map(),assessments)[0].text,/Inaccuracy/);assert.match(studyReply(candidates,new Map(),assessments,'Why this move?'),/Inaccuracy/);
 assert.equal(moveErrorText(path,new Map([[a.key,{...a,key:'stale'}]])),null);
 const changed={...a,best:{...a.best,lines:[{...a.best.lines[0],move:'a2a4',pv:['a2a4']}]}};assert.equal(moveErrorMoment(path,new Map([[a.key,changed]]),[game]),null);
 const improved={...a,played:{...a.played,score:a.best.lines[0].score}};assert.equal(moveErrorText(path,new Map([[a.key,improved]]),[game]),null);
});
test('a small but graded tactical inaccuracy receives its cause in a selected study',()=>{
 const before=['e4','e5','Nf3','Nc6','Bb5','a6'],path=[...before,'Ba4'],b=replay(before),after=replay(path),actual=after.history({verbose:true}).at(-1)!;
 // Independent legal synthetic line: ...b5 drives the bishop, with a small comparison loss.
 const a:MoveAssessment={key:analysisKey(path),beforeFen:b.fen(),afterFen:after.fen(),mover:'w',move:actual.lan,best:{key:analysisKey(before),fen:b.fen(),depth:20,terminal:false,lines:[{depth:20,move:'b5c6',pv:['b5c6'],score:{kind:'cp',value:0}}]},played:{depth:20,move:actual.lan,pv:[actual.lan,'b7b5','a4b3'],score:{kind:'cp',value:-90}}};
 assert.equal(annotateMove(a)!.kind,'inaccuracy');assert.match(criticalMoment(path,a)!.lead,/attack.*bishop on a4/);
});
test('under-board caption contains only the last move and analysis controls retain navigation without duplicate coaching',()=>{
 const html=renderToStaticMarkup(createElement(MoveSummary,{side:'Black',san:'Qd7',detail:'captured pawn'}));assert.match(html,/title="captured pawn"/);assert.equal(html.replace(/<[^>]+>/g,''),'Black: Qd7');assert.doesNotMatch(html,/Try a variation| · /);
 const controls=renderToStaticMarkup(createElement(AnalysisControls,{cursor:1,moves:['e4','e5'],onNavigate:noop,onReturn:noop}));assert.doesNotMatch(controls,/Try a variation|Analysis ·/);assert.match(controls,/Return to game/);assert.match(controls,/Next analysis move/);
});
