import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CoachText } from '../src/CoachText';
import { openingLessons, openingLesson, numberedLine } from '../src/openingLessons';
import { coachReply } from '../src/coach';
import { Board } from '../src/Board';
import { MoveHistory } from '../src/MoveHistory';
import { replay } from '../src/game';
import type { Annotation } from '../src/analysis';

test('coach text highlights squares and general SAN, preserves ECO/English and escapes HTML',()=>{
  const tokens = ['b5','Nf3','Bb5+','exd5','Rae1','Nbd2','e8=Q#','O-O','O-O-O+','Nf3?','Bb5!?','??','?','?!','!?','!!','×'];
  const html = renderToStaticMarkup(createElement(CoachText,{text:`Try ${tokens.join(' ')}. C40 stable5 What next? <script>alert(1)</script>`}));
  for (const token of tokens) assert.ok(html.includes(`class="coach-notation">${token}</span>`),token);
  assert.match(html,/C40 stable5 What next\? &lt;script&gt;/);
  assert.doesNotMatch(html,/<script>/);
  assert.equal((html.match(/class="coach-notation"/g)??[]).length,tokens.length);
});

test('opening lessons use legal example lines, exact anchors and readable ideas instead of ECO codes',()=>{
  for (const lesson of openingLessons) {
    assert.ok(numberedLine(lesson.line).startsWith('1.'));
    assert.equal(openingLesson(lesson.anchor)?.name,lesson.name);
  }
  const text = coachReply({moves:['e4','e5','Nf3'],book:null},'what is the opening?');
  assert.match(text,/King’s Knight Opening/);
  assert.match(text,/1.e4 e5 2.Nf3 Nc6/);
  assert.match(text,/attack e5/);
  assert.doesNotMatch(text,/C40/);
  assert.equal(openingLesson(['a4','a5','h4']),null);
});

test('book icons replace best stars while exceptional labels retain priority on both surfaces',()=>{
  const book = {name:'Test line',eco:'C40',source:'https://github.com/lichess-org/chess-openings',revision:'test'};
  for (const [kind,symbol,label] of [['best','★','Best move'],['great','!','Great move'],['brilliant','!!','Brilliant move'],['mistake','?','Mistake'],['miss','×','Miss'],['inaccuracy','?!','Inaccuracy'],['blunder','??','Blunder'],['interesting','!?','Interesting move']] as const) {
    const annotation:Annotation = {kind,symbol,label};
    const board = renderToStaticMarkup(createElement(Board,{chess:replay(['e4']),orientation:'w',selected:null,onSquare:()=>{},canMove:false,annotation,book}));
    const history = renderToStaticMarkup(createElement(MoveHistory,{moves:['e4'],annotations:new Map([[0,annotation]]),books:new Map([[0,book]])}));
    if (kind === 'best') {
      assert.match(board,/book-annotation/); assert.match(history,/history-book/);
      assert.doesNotMatch(board,/move-annotation best/); assert.doesNotMatch(history,/history-annotation best/);
      const unbooked = renderToStaticMarkup(createElement(Board,{chess:replay(['e4']),orientation:'w',selected:null,onSquare:()=>{},canMove:false,annotation}));
      assert.match(unbooked,/move-annotation best/);
    } else {
      assert.ok(board.includes(`move-annotation ${kind}`));
      assert.ok(history.includes(`history-annotation ${kind}`));
      assert.doesNotMatch(board,/book-annotation/);
      assert.doesNotMatch(history,/history-book/);
    }
  }
});
