import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {namedOpeningReply,openingDiscussion,openingTopicReply,usesOpeningDiscussion,openingPositionQuestion,beginOpeningStudy} from '../src/openingCoach';
import {openingAtPosition,validateBook,type BookData} from '../src/openings';
import {replay,createGame} from '../src/game';
import {freePosition} from '../src/exploration';
import {OpeningCoachPanel} from '../src/OpeningCoachPanel';
import {AttemptFeedbackPanel} from '../src/AttemptFeedbackPanel';
import type {AttemptFeedback} from '../src/attemptCoach';
import {PositionCoachPanel} from '../src/PositionCoachPanel';
import {positionBrief} from '../src/positionCoach';
import {coachReply} from '../src/coach';

const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
// A synthetic move order; the private reported PGN is used only in temporary browser checks.
const flexible=['a3','h6','d4','d5','c4','Nf6','Nf3'];
const noop=()=>{};
test('a named opening question explains the reached variation and offers its practical alternatives',()=>{
  // Published O’Kelly starting position from Boekelman’s theoretical overview.
  const moves=['e4','c5','Nf3','a6'];
  const context={moves,book,human:'w' as const,analyzingPosition:true};
  for(const question of ["what is the O'Kelly Variation?",'What’s the O’Kelly?', 'Could you explain the O’Kelly Variation?']){
    const answer=coachReply(context,question);
    assert.match(answer,/2\.Nf3 a6.*cover b5.*attack the knight on d4/);
    assert.match(answer,/3\.c3.*3\.c4/);
  }
  assert.ok(namedOpeningReply(moves,null,'Explain the O’Kelly Variation.'));
  assert.equal(namedOpeningReply(moves.slice(0,-1),book,'Explain the O’Kelly Variation.'),undefined);
  assert.equal(namedOpeningReply(moves,book,'What is the Kelly Variation?'),undefined);
  assert.match(namedOpeningReply(['e4','c5','Nf3','d6','d4','cxd4','Nxd4','Nf6','Nc3','a6'],book,'What is the Najdorf Variation?')!,/Najdorf Variation.*reached it/);
});
test('opening identities use exact published endpoints rather than a longer future variation name',()=>{
  assert.match(openingAtPosition(replay(['d4','d5','c4','Nf6']),book)!.name,/Marshall Defense/);
  assert.equal(openingAtPosition(replay(['d4','d5','c4','Nf6','Nf3']),book),null);
  assert.equal(openingAtPosition(replay(['d4','d5','c4','e6','Nc3','c5']),book)!.name,'Tarrasch Defense');
  const semi=openingAtPosition(replay(['d4','d5','c4','e6','Nc3','Nf6','Nf3','c5']),book)!;
  assert.match(semi.name,/Semi-Tarrasch/);
});
test('a developing Queen’s Gambit move receives opening plans and conditional setup choices',()=>{
  const context=openingDiscussion(flexible,'w',book)!;
  assert.match(context.title,/Queen’s Gambit Declined.*Marshall/);assert.match(context.summary.join(' '),/Nf3 develops.*protection.*d4/);
  assert.ok(context.topics.some(topic=>topic.id==='plans'));assert.ok(context.topics.some(topic=>topic.id==='catalan'));
  const catalan=context.topics.find(topic=>topic.id==='catalan')!;
  assert.match(catalan.explanation.join(' '),/If Black next plays \.\.\.e6/);
  const html=renderToStaticMarkup(createElement(OpeningCoachPanel,{discussion:context}));
  assert.doesNotMatch(html,/Try another move|Explore variations|Study this Catalan setup/);
  assert.doesNotMatch(html,/Opening topics|Study this Catalan setup|<details/);
  const disclosed={...positionBrief(flexible,'w'),showMoves:true,state:'ready' as const,choices:[{key:'example',fen:replay(flexible).fen(),move:'e7e6',san:'e6',score:''}]};
  const requested=renderToStaticMarkup(createElement(PositionCoachPanel,{brief:disclosed,opening:createElement('p',null,'Opening discussion'),onTry:noop,onAsk:noop,onLearning:noop,onRetry:noop}));
  assert.match(requested,/Examine e6 line/,'an explicit answer request remains available during an opening discussion');
});
test('the early c-pawn counterattack changes the lesson without falsely naming it Tarrasch',()=>{
  const context=openingDiscussion([...flexible,'c5'],'w',book)!;
  assert.match(context.title,/early \.\.\.c5/);assert.doesNotMatch(context.title,/Tarrasch Defense/);
  assert.match(context.summary.join(' '),/c5 now attacks d4/);assert.match(context.summary.join(' '),/e-pawn is still on e7/);
  assert.ok(context.topics.some(topic=>topic.id==='center'));assert.ok(!context.topics.some(topic=>topic.id==='catalan'));
  assert.match(openingTopicReply(context,'Is this a Tarrasch?')!,/standard Tarrasch.*e6/);
  assert.equal(openingDiscussion([...flexible,'c5','cxd5'],'w',null),null,'changed structure does not retain the same plans merely by history');
});
test('the Catalan label requires the actual setup, including a real open-Catalan capture',()=>{
  const closed=[...flexible,'e6','g3'],open=[...closed,'dxc4'];
  assert.equal(openingDiscussion(closed,'w',book)!.title,'Catalan setup');
  assert.equal(openingDiscussion(open,'w',book)!.title,'Catalan · open center');
  const black=openingDiscussion(closed,'b',book)!;
  assert.match(black.topics[0].explanation[0],/Your aim as Black/);
  assert.doesNotMatch(openingDiscussion(flexible,'w',book)!.title,/Catalan/);
  assert.equal(openingDiscussion(['e4','e5','Qh5','Nc6','Bc4','Nf6','Qxf7#'],'w',book),null);
});
test('routine success has no corrective retry action, while an actual mistake retains guidance and retry',()=>{
  const base:AttemptFeedback={state:'good',title:'Your move',text:'A sound developing choice.',question:'',canExplore:false};
  const good=renderToStaticMarkup(createElement(AttemptFeedbackPanel,{feedback:base,onExplore:noop,onTryAgain:noop,onHint:noop,onRetry:noop,showMoves:false}));
  assert.doesNotMatch(good,/Try another move|Explore variations|Another hint/);
  const error=renderToStaticMarkup(createElement(AttemptFeedbackPanel,{feedback:{...base,state:'retry',canExplore:true},onExplore:noop,onTryAgain:noop,onHint:noop,onRetry:noop,showMoves:false}));
  assert.match(error,/Try another move/);assert.match(error,/Another hint/);
});
test('topic studies reach legal illustrative setups and recapture branches without changing the saved game',()=>{
  const game={...createGame('w',1200),moves:flexible},saved=JSON.stringify(game),state=freePosition(game,flexible,null);
  const topic=openingDiscussion(flexible,'w',book)!.topics.find(topic=>topic.id==='catalan')!;
  const study=beginOpeningStudy(state,topic);
  assert.deepEqual(study.moves,[...flexible,'e6','g3']);assert.equal(study.learner,'w');assert.equal(study.lineStudy?.topic?.title,'A Catalan setup');
  assert.equal(replay(study.moves).get('g3')?.type,'p');
  const tension=[...flexible,'c5'],center=openingDiscussion(tension,'w',book)!.topics.find(topic=>topic.id==='center')!;
  const comparison=beginOpeningStudy(freePosition({...game,moves:tension},tension,null),center);
  assert.equal(comparison.variations?.length,2);for(const line of comparison.variations!)assert.doesNotThrow(()=>replay(line.moves));
  assert.equal(JSON.stringify(game),saved);
});
test('the source identity index stays optional and rejects invalid name references',()=>{
  const {targets,...old}=book;assert.doesNotThrow(()=>validateBook(old));assert.equal(openingAtPosition(replay(['d4','d5','c4','Nf6']),old as BookData),null);
  assert.throws(()=>validateBook({...book,targets:{bad:book.names.length+3}}));
  assert.throws(()=>validateBook({...book,targets:[]}));
});
test('opening follow-ups stay on the current discussion and preserve older family-specific opening answers',()=>{
  const before=openingDiscussion(flexible,'w',book)!,after=openingDiscussion([...flexible,'c5'],'w',book)!;
  assert.match(openingTopicReply(before,'What are the plans?')!,/Nf3 supports d4/);
  assert.match(openingTopicReply(after,'What does Black want with c5?')!,/c5|center/);
  assert.equal(usesOpeningDiscussion(after,'Is this a Tarrasch?'),true);
  assert.equal(openingPositionQuestion(after,'Is this a Tarrasch?'),true);
  for(const question of ['Why Nf3?','Why 4.Nc3?','Why was my last move good?','What is the idea of Black’s last move?'])assert.equal(openingPositionQuestion(after,question),false,question);
  const italian=openingDiscussion(['e4','e5','Nf3','Nc6','Bc4'],'w',book)!;
  assert.equal(usesOpeningDiscussion(italian,'What opening is this?'),false);assert.equal(usesOpeningDiscussion(italian,'What is the plan?'),true);
});
