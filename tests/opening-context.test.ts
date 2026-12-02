import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {coachPositionContext} from '../src/coachPositionContext';
import {coachReply} from '../src/coach';
import {positionRequest} from '../src/positionCoach';
import {replay} from '../src/game';
import {validateBook} from '../src/openings';
import {OpeningMenuButton} from '../src/OpeningMenuButton';
import {CoachComposer} from '../src/CoachComposer';
import {positionStory} from '../src/positionStory';
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
const catalog=JSON.parse(readFileSync(new URL('../public/opening-examples.json',import.meta.url),'utf8'));
// Public source route: no private reported game is stored in the test suite.
const route:string[]=catalog.routes.find((route:{family:string;id:string})=>route.family==='Sicilian Defense'&&route.id==='main').line;
test('position questions identify the selected half-move and preserve its exact submission snapshot',()=>{
 const selected=route.slice(0,6),request=positionRequest('what are some ideas for white here?',selected)!;
 assert.deepEqual(request.moves,selected);assert.equal(request.intent,'position');assert.match(request.label,/After 3\.\.\.cxd4 · White to move/);
 const original=coachPositionContext(request.moves);assert.equal(replay(request.moves).get('d4')?.color,'b');
 selected.push(route[6]);assert.equal(request.moves.length,6);assert.equal(original.ply,6);assert.equal(original.round,3);assert.equal(original.fen,replay(route.slice(0,6)).fen());
 const later=coachPositionContext(route.slice(0,7));assert.match(later.label,/After 4\.Nxd4 · Black to move/);assert.notEqual(later.fen,original.fen);
 assert.match(coachPositionContext([]).label,/Starting position · White to move/);
});
test('ideas for the actual position do not become a generic opening lesson after the pawn has gone',()=>{
 const old=coachReply({moves:route.slice(0,6),human:'w',book,intent:'position'},'what are some ideas for white here?');assert.match(old,/pawn on d4/);
 for(const ply of [7,9,10]){
  const moves=route.slice(0,ply),board=replay(moves);assert.equal(board.get('d4')?.type,'n');
  for(const question of ['what are some ideas for white here?','What are some ideas for White in this opening position?'])for(const story of [undefined,positionStory(moves,'w',book)]){const reply=coachReply({moves,human:'w',book,intent:'position',story},question);
  assert.doesNotMatch(reply,/pawn on d4 is|Black’s c5 pawn contests|In this Open Sicilian example/);}
 }
});
test('the header entry is one named button and the composer states the current board context',()=>{
 const html=renderToStaticMarkup(createElement(OpeningMenuButton,{onOpen:()=>{},active:false}));assert.equal((html.match(/<button/g)??[]).length,1);assert.match(html,/aria-label="Opening topics"/);assert.match(html,/Openings/);
 const label=coachPositionContext(route.slice(0,6)).label,composer=renderToStaticMarkup(createElement(CoachComposer,{enabled:true,onAsk:()=>{},contextLabel:label}));assert.match(composer,/After 3\.\.\.cxd4/);assert.match(composer,/White to move/);assert.match(composer,/Ask the coach/);
});
