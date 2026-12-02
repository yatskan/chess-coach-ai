import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { coachComment, coachReply, openingContext, legalLine, criticalBest, coachTimeline, type CoachContext } from '../src/coach';
import { replay } from '../src/game';
import { validateBook } from '../src/openings';
import { Board } from '../src/Board';
import type { Annotation, MoveAssessment } from '../src/analysis';
import {candidateIdea} from '../src/positionCoach';

const book = validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json', import.meta.url), 'utf8')));
function mistake(): CoachContext {
  const moves = ['f3','e5','g4'];
  const beforeFen = replay(moves.slice(0,-1)).fen(), afterFen = replay(moves).fen();
  const assessment: MoveAssessment = { key: moves.join(' '), beforeFen, afterFen, mover:'w',move:'g2g4',
    best:{key:'f3 e5',fen:beforeFen,depth:16,terminal:false,lines:[{score:{kind:'cp',value:0},depth:16,move:'e2e4',pv:['e2e4','g8f6']}]},
    played:{score:{kind:'mate',winner:'b',moves:1},depth:16,move:'g2g4',pv:['g2g4','d8h4']} };
  return {moves,book,assessment,human:'w'};
}

test('None is silent; Light withholds ordinary moves; Heavy describes every move', () => {
  const context = {moves:['e4'],book};
  assert.equal(coachComment(context,'none'),null);
  assert.equal(coachComment(context,'light'),null);
  assert.match(coachComment(context,'heavy')!, /e4 takes space in the center.*opens a diagonal.*bishop on f1/);
  assert.match(coachComment(context,'heavy')!, /How can Black challenge the pawn on e4/);
});

test('mistake coaching is hint-first and reveals a legal line only on request', () => {
  const context = mistake();
  const hint = coachComment(context,'light')!;
  assert.match(hint,/Blunder \(\?\?\)/);
  assert.match(hint,/forced mating attack.*king on e1/);
  assert.doesNotMatch(hint,/Let’s look|score drop|explanation|escape squares/);
  assert.doesNotMatch(hint,/Qh4|e4 Nf6/);
  assert.doesNotMatch(coachReply(context,'why was this a mistake?'),/Qh4|e4 Nf6/);
  const root = context.assessment!.beforeFen.split(' ').slice(0,4).join(' ');
  context.book = { ...book, positions: { ...book.positions, [root]: { e2e4: 0 } } };
  assert.doesNotMatch(coachComment(context,'light')!, /Recorded alternatives:|e4 Nf6/);
  assert.match(coachReply(context,'show the line'),/Qh4#/);
  context.assessment = {...context.assessment!, key:'another game'};
  assert.doesNotMatch(coachReply(context,'why was this a mistake?'),/forced mating/);
});

test('mistake ? is used in coach feedback and on the board', () => {
  const context = mistake(); context.assessment!.played.score = {kind:'cp',value:-160};
  assert.match(coachComment(context,'light')!,/Mistake \(\?\)/);
  const grade: Annotation = {symbol:'?',kind:'mistake',label:'Mistake'};
  const html = renderToStaticMarkup(createElement(Board, {chess:replay(context.moves),orientation:'w',selected:null,canMove:false,onSquare:()=>{},annotation:grade}));
  assert.match(html,/move-annotation mistake[^>]*>\?</);
});

test('recent badges survive the reply only while the moved piece still occupies its destination', () => {
  const grade: Annotation = {symbol:'?',kind:'mistake',label:'Mistake'};
  const render = (moves:string[],index:number) => renderToStaticMarkup(createElement(Board,{chess:replay(moves),orientation:'w',selected:null,canMove:false,onSquare:()=>{},recentAnnotations:new Map([[index,grade]])}));
  assert.match(render(['e4','e5'],0),/move-annotation mistake/);
  assert.doesNotMatch(render(['e4','d5','exd5','Qxd5'],2),/move-annotation mistake/);
});

test('opening departures name the source opening and offer legal recorded alternatives without declaring a novelty', () => {
  const moves = ['e4','e5','Nf3','Nc6','Bc4'];
  const board = replay(moves);
  const key = board.fen().split(' ').slice(0,4).join(' ');
  const outside = board.moves({verbose:true}).find(move => !book.positions[key]?.[move.lan] && candidateIdea(moves,move.lan))!;
  const context: CoachContext = {moves:[...moves,outside.san],book};
  context.assessment = syntheticAssessment(context.moves,0);
  assert.match(openingContext(context.moves,book)!.name!,/Italian/);
  assert.equal(openingContext(context.moves,book)!.departure,true);
  assert.match(coachComment(context,'light')!,/Qe7 adds protection to the central pawn on e5/);
  assert.doesNotMatch(coachComment(context,'light')!,/critical choice|doesn’t make your move wrong|think about the plan/);
  assert.match(coachReply(context,'what opening is this?'),/typical line/);
});

test('good move guidance needs a substantial verified alternative gap and never invents brilliance', () => {
  const moves=['e4','e5','Nf3'];
  const context:CoachContext={moves,human:'w',book:null,assessment:syntheticAssessment(moves,0)};
  const assessment = context.assessment!;
  assessment.best.lines.push({score:{kind:'cp',value:-200},depth:16,move:'a2a3',pv:['a2a3']});
  assert.equal(criticalBest(context),true);
  assert.match(coachComment(context,'light')!,/Nf3 develops the knight.*attacks Black’s pawn on e5/);
  assert.doesNotMatch(coachComment(context,'light')!,/brilliant/i);
  context.human = 'b';
  assert.match(coachReply(context,'why was that a good move?'),/Nf3 develops the knight.*attacks Black’s pawn on e5/);
  assert.doesNotMatch(coachReply(context,'why was that a good move?'),/Nicely found|strong reply|What does it threaten/);
  context.human = 'w';
  assessment.best.lines[1].score = {kind:'cp',value:-10};
  assert.equal(criticalBest(context),false);
});

test('followups reject stale evaluation and illegal continuations', () => {
  const context = mistake();
  context.observation = {...context.assessment!.best, key:context.moves.join(' ')};
  assert.match(coachReply(context,'evaluation?'),/don’t have an evaluation/);
  assert.equal(legalLine(replay([]).fen(),['e2e4','e7e5','e4e7','b8c6']),'e4 e5');
  assert.match(coachReply(context,'please invent a game'),/don’t have enough evidence/);
});

function syntheticAssessment(moves: readonly string[], loss: number): MoveAssessment {
  const before = replay(moves.slice(0,-1)), after = replay(moves);
  const actual = after.history({verbose:true}).at(-1)!;
  const other = before.moves({verbose:true}).find(move=>move.lan !== actual.lan)!;
  const first = {depth:16,score:{kind:'cp' as const,value:0},move: loss ? other.lan : actual.lan,pv:[loss ? other.lan : actual.lan]};
  return {key:moves.join(' '),beforeFen:before.fen(),afterFen:after.fen(),mover:actual.color,move:actual.lan,
    best:{key:moves.slice(0,-1).join(' '),fen:before.fen(),depth:16,terminal:false,lines:[first]},
    played:{depth:16,score:{kind:'cp',value:actual.color === 'w' ? -loss : loss},move:actual.lan,pv:[actual.lan]}};
}

test('Light interrupts for supported learner errors; unsupported score-only grades stay silent',()=>{
  const context = mistake(); context.human = 'b';
  assert.match(coachComment(context,'light')!,/forced mating attack.*king on e1/,'a supported major opponent error is also a learning opportunity');
  context.human = 'w'; context.assessment!.played.score = {kind:'cp',value:-100};
  assert.equal(coachComment(context,'light'),null);
  const moves = ['e4','e5','Nf3','Nc6','Bc4','Bc5','d3','d6','Nc3','Nf6'];
  const contexts = moves.map((_,index):CoachContext=>{
    const path = moves.slice(0,index+1);
    return {moves:path,book:null,human:'w',assessment:syntheticAssessment(path,160)};
  });
  assert.deepEqual(coachTimeline(contexts,'light').map(item=>item.index),[]);
  contexts[2].assessment!.played.score = {kind:'cp',value:-300};
  assert.deepEqual(coachTimeline(contexts,'light').map(item=>item.index),[]);
  assert.equal(coachTimeline(contexts,'heavy').length,0);
  const supported=mistake();
  assert.deepEqual(coachTimeline([supported,supported],'light').map(item=>item.index),[0,1]);
});

test('a routine best star is a badge, not a Light coaching interruption',()=>{
  const moves = ['e4'];
  const context:CoachContext = {moves,book,human:'w',assessment:syntheticAssessment(moves,0)};
  assert.equal(coachComment(context,'light'),null);
});
