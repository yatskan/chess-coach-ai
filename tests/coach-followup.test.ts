import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {coachReply} from '../src/coach';
import {coachDemonstration,demonstrationLabel} from '../src/coachDemonstration';
import {asksForSolution,challengesAssessment} from '../src/coachIntent';
import {replay,createGame} from '../src/game';
import type {MoveAssessment} from '../src/analysis';
import {explore,selectVariation} from '../src/exploration';
import {studyVariations,variationTree,referencePath,type StudyVariation} from '../src/variations';
import {CoachText,coachMoveReference} from '../src/CoachText';
import {CoachVariations} from '../src/CoachVariations';
import {resolveCoachTarget} from '../src/coachTarget';
import {positionRequest} from '../src/positionCoach';
import {matchesCheckingPawnTypo,guideInquiry} from '../src/guideInquiry';
import {parseProposals} from '../src/moveProposals';
import {resolveRecordedLine} from '../src/recordedLine';

function comparison() {
  const moves=['e4'],beforeFen=replay([]).fen();
  const assessment:MoveAssessment={key:'e4',beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'e2e4',
    best:{key:'',fen:beforeFen,depth:20,terminal:false,lines:[{move:'d2d4',pv:['d2d4','d7d5','c2c4'],depth:20,score:{kind:'cp',value:10}}]},
    played:{move:'e2e4',pv:['e2e4','e7e5','g1f3','b8c6'],depth:20,score:{kind:'cp',value:-110}}};
  const viewedMoves=['e4','e5','Nf3','Nc6'];
  return {moves,assessment,human:'w' as const,book:null,viewed:{moves:viewedMoves,observation:{key:viewedMoves.join(' '),fen:replay(viewedMoves).fen(),depth:20,terminal:false,lines:[{move:'f1b5',pv:['f1b5'],depth:20,score:{kind:'cp' as const,value:-90}}]}}};
}

test('a small-advantage challenge discusses the opportunity lost and the actual endpoint, not the score signs',()=>{
  const context=comparison(),question='I dont quite understand why e4 was such a bad move after all since it only ended up with a slight advantage to black';
  assert.equal(challengesAssessment(question),true);
  const reply=coachReply(context,question);
  assert.match(reply,/modest disadvantage.*decisive loss/);
  assert.match(reply,/d4 was evaluated at \+0.1.*e4 was evaluated at −1.1/);
  assert.match(reply,/1.2 pawns of evaluation/);
  assert.match(reply,/selected.*−0.9/);
  assert.doesNotMatch(reply,/positive number|Positive favors|negative number|negative favors/);
  const demo=coachDemonstration(context,question)!;
  assert.equal(demo.teaching?.mode,'consequence');
  const stale={...context,viewed:{...context.viewed,observation:{...context.viewed.observation,key:'other'}}};
  assert.doesNotMatch(coachReply(stale,question),/selected.*−0.9/);
  assert.equal(challengesAssessment('evaluation?'),false);
  assert.equal(challengesAssessment('why only a slight advantage? just a hint'),false);
});

test('prose can link pawn moves and moves on another validated branch without turning target squares into moves',()=>{
  const lines=studyVariations({moves:['e4','e5','Nf3','Nc6'],start:0,alternatives:[['d4','d5','c4','e6']]});
  const text='Compare 1.d4 d5 2.c4 e6. The knight on c4 is a target.';
  const html=renderToStaticMarkup(createElement(CoachText,{text,variations:lines,onReference:()=>{}}));
  for(const label of ['1.d4','1...d5','2.c4','2...e6'])assert.ok(html.includes(`Show position after ${label}`));
  assert.equal((html.match(/Show position after 2.c4/g)??[]).length,1,'the square c4 in the last sentence is not a move link');
  const sameReply:StudyVariation[]=[{id:'main',label:'Played',moves:['e4','e5'],start:0,role:'played'},{id:'alt',label:'Alternative',moves:['d4','e5'],start:0,role:'better'}];
  const first=coachMoveReference('1.d4 e5',2,'d4',sameReply)!;
  assert.equal(first.lineId,'alt');
  const second=coachMoveReference('1.d4 e5',5,'e5',sameReply,first.lineId)!;
  assert.deepEqual(referencePath(sameReply,second),['d4','e5']);
});

test('a material objection about my last move targets that move even after an opponent reply',()=>{
  const moves=['e4','e5','Nf3','Nc6'];
  const question='Why was my last move a blunder? Am I not up a knoght?';
  assert.equal(challengesAssessment(question),true);
  assert.deepEqual(resolveCoachTarget(question,moves,'w',4,['e4']).moves,moves.slice(0,3));
  const context=comparison();
  context.assessment.played.score={kind:'cp',value:90};
  context.assessment.best.lines[0].score={kind:'cp',value:800};
  const reply=coachReply(context,question);
  assert.match(reply,/still have the better position.*larger advantage/);
  assert.doesNotMatch(reply,/modest disadvantage/);
});

test('a pawn restriction question compares the square covered with central counterplay and a supported pawn push',()=>{
  const before=['e3','e6','d4','d5','Nf3','Nc6','Bd3','Na5'];
  const moves=[...before,'b3'],root=replay(before);
  const best=root.move('c3');
  const played=replay(moves),pv=['b2b3',...['c5','O-O','Nc6'].map(san=>played.move(san).lan)];
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen:best.before,afterFen:replay(moves).fen(),mover:'w',move:pv[0],
    best:{key:before.join(' '),fen:best.before,depth:16,terminal:false,lines:[
      {move:best.lan,pv:[best.lan],depth:16,score:{kind:'cp',value:140}}]},
    played:{move:pv[0],pv,depth:16,score:{kind:'cp',value:56}}};
  const context={moves,assessment,human:'w' as const,book:null};
  const why='Why was my last move an inaccuracy? I wanted to restrict the knight.';
  const live=[...moves,'b6'];
  assert.deepEqual(resolveCoachTarget(why,live,'w',live.length).moves,moves);
  assert.match(coachReply(context,why),/b3 adds pawn control of c4.*knight on a5.*d4 with 5\.\.\.c5.*6\.O-O.*6\.\.\.Nc6.*c3 reinforces d4.*b4 to attack the knight/);
  assert.match(coachReply(context,'What would have been a better alternative?'),/c3 reinforces d4/);
  assert.doesNotMatch(coachReply(context,'Just a hint. Why was b3 an inaccuracy?'),/\bc3\b|\bb4\b/);
  const noKnightReturn={...context,assessment:{...assessment,played:{...assessment.played,pv:pv.slice(0,3)}}};
  assert.doesNotMatch(coachReply(noKnightReturn,why),/brings? the knight back|reinforces d4/);
});

test('a retreat exposes a bishop exchange and the requested alternative explains what the knight was doing',()=>{
  const before=['Nf3','d5','h3','h5','e3','Nc6','Be2','Bg4','O-O','Nf6'];
  const moves=[...before,'Nh2'],beforeFen=replay(before).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'f3h2',
    best:{key:before.join(' '),fen:beforeFen,depth:20,terminal:false,lines:[
      {move:'d2d4',pv:['d2d4'],depth:20,score:{kind:'cp',value:310}}]},
    played:{move:'f3h2',pv:['f3h2','g4e2','d1e2','g7g5'],depth:20,score:{kind:'cp',value:60}}};
  const context={moves,assessment,human:'w' as const,book:null};
  const why='Why was my last move a blunder?';
  assert.match(coachReply(context,why),/^Nh2 clears f3.*trade bishops on e2.*Bxe2 Qxe2.*g5/);
  assert.doesNotMatch(coachReply(context,why),/d4|evaluated/);
  const demo=coachDemonstration(context,why)!;
  assert.equal(demonstrationLabel(demo),'Compare the stronger move');
  assert.equal(demo.moves.at(-1),'d4');
  const alternative='What would have been a better alternative';
  const live=[...moves,'Bxe2'];
  assert.equal(positionRequest(alternative,live),undefined);
  assert.deepEqual(resolveCoachTarget(alternative,live,'w',live.length,moves).moves,moves);
  assert.match(coachReply(context,alternative),/^6\.d4 .*bishop on c1.*knight stays on f3/);
  assert.match(coachReply(context,alternative),/takes the knight with Bxf3, Bxf3 recaptures with the bishop/);
  assert.equal(asksForSolution('What would have been better? Just a hint.'),false);
  assert.doesNotMatch(coachReply(context,'Why was Nh2 a blunder? Just a hint.'),/d4|Bxe2 Qxe2/);
  assert.doesNotMatch(coachReply({...context,assessment:{...assessment,played:{...assessment.played,pv:['f3h2','c6d4']}}},why),/trade bishops on e2/);
});

test('an alternative to a named historical move is answered from before that move',()=>{
  const before=['e4','d5','exd5','Qxd5','Nc3','Qe5+'];
  const moves=[...before,'Be2'],live=[...moves,'Nf6'],beforeFen=replay(before).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'f1e2',
    best:{key:before.join(' '),fen:beforeFen,depth:20,terminal:false,lines:[{move:'d1e2',pv:['d1e2','e5e2','f1e2'],depth:20,score:{kind:'cp',value:170}}]},
    played:{move:'f1e2',pv:['f1e2'],depth:20,score:{kind:'cp',value:60}}};
  const context={moves,assessment,human:'w' as const,book:null};
  for(const question of ['What would have been a better move for White instead of 4.**Be2**?', 'What should White have played instead of 4.Be2?', 'In my game, what was the better alternative to 4.Be2?']) {
    assert.equal(parseProposals(question,live),null);
    assert.equal(resolveRecordedLine(question,live),null);
    assert.equal(positionRequest(question,live),undefined);
    assert.deepEqual(resolveCoachTarget(question,live,'w').moves,moves);
    assert.match(coachReply(context,question),/4\.Qe2.*blocks the check.*queen trade.*Qxe2\+.*Bxe2.*develops/);
    const demo=coachDemonstration(context,question)!;
    assert.equal(demonstrationLabel(demo),'Compare the stronger move');
    assert.deepEqual(demo.moves.slice(0,7),[...before,'Qe2']);
  }
  assert.deepEqual(resolveCoachTarget('What should Black have played instead?',live,'w',live.length,moves).moves,live);
  assert.ok(resolveCoachTarget('What would have been better than 5.Be2?',live,'w').error);
  assert.equal(asksForSolution('What should White have played instead of 4.Be2? Just a hint.'),false);
  assert.equal(parseProposals('Could I have played Qe2 instead of Be2?',before)!.entries[0].san,'Qe2');
});

test('a follow-up contrasting earlier advice with a later move explains the later board',()=>{
  const before=['d4','Nf6','e3','e5','d5','c6','Nc3','Bd6','h3','Bb4'];
  const moves=[...before,'Qe2'],live=[...moves,'Nxd5'],beforeFen=replay(before).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'d1e2',
    best:{key:before.join(' '),fen:beforeFen,depth:20,terminal:false,lines:[{move:'d5c6',pv:['d5c6'],depth:20,score:{kind:'cp',value:186}}]},
    played:{move:'d1e2',pv:['d1e2','f6d5'],depth:20,score:{kind:'cp',value:25}}};
  const context={moves,assessment,human:'w' as const,book:null};
  for(const question of ["You said you'd play 5.**Qe2**. Now that I played 6.**Qe2**, why is it a mistake?", 'Why was 6.Qe2 a mistake when you recommended 5.Qe2?']) {
    assert.deepEqual(resolveCoachTarget(question,live,'w').moves,moves);
    assert.equal(parseProposals(question,live),null);
    assert.equal(positionRequest(question,live),undefined);
    assert.match(coachReply(context,question),/5\.Qe2.*knight on c3 could recapture on d5.*5\.\.\.Bb4.*king on e1.*6\.\.\.Nxd5 wins the pawn/);
    assert.doesNotMatch(coachReply(context,`${question} Just a hint.`),/6\.\.\.Nxd5 wins the pawn/);
  }
  assert.match(resolveCoachTarget('You said 5.Qe2. Now why was 7.Qe2 a mistake?',live,'w').error!,/7\.Qe2/);
  assert.equal(resolveCoachTarget('Why was 5.h3 followed by 6.Qe2?',live,'w').label,'5.h3');
});

test('a displayed checking pawn move can clarify a typo only when the typed move is illegal',()=>{
  assert.equal(matchesCheckingPawnTypo('a5+','h5+',['h5+','Nf3']),true);
  assert.equal(matchesCheckingPawnTypo('a5+','h5+',['h5+','a5']),false);
  assert.equal(matchesCheckingPawnTypo('a5+','h5+',['h5+','b5+']),false);
  assert.equal(matchesCheckingPawnTypo('a4+','h5+',['h5+']),false);
  const moves=['f3','e5','g4','Qh4#'];
  const branch={...explore(createGame('w',1600),{title:'Example',moves,start:3},'test',null),guideActive:true};
  assert.match(guideInquiry(branch,'Why play 2...Qh4# in the suggested continuation?')?.reply ?? '',/checkmate/);
  assert.equal(guideInquiry(branch,'Why was 2...Qh4# a blunder in the suggested continuation?'),undefined);
});

test('the tree keeps a shared trunk once and branches at the first different move',()=>{
  const lines=studyVariations({moves:['e4','e5','Nf3','Nc6'],start:0,alternatives:[['e4','e5','Nc3','Nf6']]});
  const tree=variationTree(lines);
  assert.equal(tree.children.length,1);
  assert.equal(tree.children[0].san,'e4');
  const fork=tree.children[0].children[0];assert.equal(fork.san,'e5');
  assert.deepEqual(fork.children.map(node=>node.san),['Nf3','Nc3']);
  const html=renderToStaticMarkup(createElement(CoachVariations,{lines,activeLine:'main',ply:3,onSelect:()=>{}}));
  assert.match(html,/Variations after 1...e5/);
  assert.equal((html.match(/Variation position after 1.e4/g)??[]).length,1);
  assert.match(html,/Variation position after 2.Nc3/);
});

test('switching lines preserves both branches, current history and the original game',()=>{
  const context=comparison(),demo=coachDemonstration(context,'show continuation')!;
  const game={...createGame('w',1200),moves:['e4','e5']},original=JSON.stringify(game);
  const branch=explore(game,demo,'test',null);
  const alternative=branch.variations!.find(line=>line.role==='better')!;
  const switched=selectVariation(branch,{lineId:alternative.id,ply:1});
  assert.deepEqual(replay(switched.moves.slice(0,switched.cursor)).history(),['d4']);
  assert.equal(switched.teaching?.assessment,context.assessment);
  const back=selectVariation(switched,{lineId:'main',ply:3});
  assert.deepEqual(replay(back.moves.slice(0,back.cursor)).history(),['e4','e5','Nf3']);
  assert.equal(back.id,branch.id);assert.equal(back.returnCursor,branch.returnCursor);
  const legacy=selectVariation({...branch,variations:undefined,activeVariation:undefined},{lineId:alternative.id,ply:1});
  assert.equal(legacy.variations!.length,2);
  assert.deepEqual(selectVariation(legacy,{lineId:'main',ply:3}).moves,branch.moves);
  assert.equal(selectVariation(back,{lineId:'unknown',ply:2}),back);
  assert.equal(selectVariation(back,{lineId:'main',ply:500}),back);
  assert.equal(JSON.stringify(game),original);
  const target=resolveCoachTarget('why was e4 bad despite a slight advantage?',switched.moves,'w',switched.cursor,undefined,branch.variations!.map(line=>line.moves));
  assert.deepEqual(target.moves,['e4']);
});
