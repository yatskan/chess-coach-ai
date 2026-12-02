import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {gameMoveCoaching,type TimelineComment} from '../src/coachMoveRound';
import {questionsByPosition,questionPosition,groupCoachingMoves} from '../src/coachFeed';
import {CoachMovePair} from '../src/CoachMovePair';
import {validateBook} from '../src/openings';
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
const catalog=JSON.parse(readFileSync(new URL('../public/opening-examples.json',import.meta.url),'utf8'));
const moves:string[]=catalog.games.find((game:{id:string})=>game.id==='LtaxEabX').moves.slice(0,12);
test('the game feed retains all played moves and groups exact prefixes chronologically',()=>{
 const entries=gameMoveCoaching(moves,'w',book,new Map(),[],'light');assert.equal(entries.length,moves.length);
 assert.deepEqual(entries.map(entry=>entry.ply),moves.map((_,index)=>index+1));for(const entry of entries)assert.deepEqual(entry.moves,moves.slice(0,entry.ply));
 const rounds=groupCoachingMoves(entries);assert.deepEqual(rounds.map(group=>group.number),[1,2,3,4,5,6]);assert.deepEqual(rounds[2].entries.map(entry=>entry.ply),[5,6]);
 const before=gameMoveCoaching(moves.slice(0,5),'w',book,new Map(),[],'light'),after=gameMoveCoaching(moves.slice(0,6),'w',book,new Map(),[],'light');assert.deepEqual(after.slice(0,5),before);
});
test('questions remain at their exact move regardless of later question arrival or game progress',()=>{
 const first={id:'first',moves:moves.slice(0,6)},latest={id:'latest',moves:[...moves]},followup={id:'followup',moves:moves.slice(0,6)};
 const map=questionsByPosition([first,latest,followup],moves);assert.deepEqual(map.get(moves.slice(0,6).join(' '))?.map(item=>item.id),['first','followup']);assert.deepEqual(map.get(moves.join(' '))?.map(item=>item.id),['latest']);
 assert.equal(questionsByPosition([first],moves.slice(0,7)).get(moves.slice(0,6).join(' '))?.[0],first);
 assert.equal(questionsByPosition([{id:'other',moves:['d4','d5']}],moves).size,0);
 assert.equal(questionsByPosition([{id:'future',moves:[...moves,'a3']}],moves).size,0);
 assert.equal(questionsByPosition([{id:'start',moves:[]}],moves).get('')?.[0].id,'start');
});
test('prospective moves and unresolved references attach to their starting board, not an unplayed future',()=>{
 const root=moves.slice(0,6),proposal={id:'proposal',moves:[...root,'a3'],proposal:{root}},unresolved={id:'error',moves:[],viewedMoves:root,error:'Move not found'};
 assert.equal(questionPosition(proposal),root);assert.equal(questionPosition(unresolved),root);
 assert.deepEqual(questionPosition({id:'intent',moves:[...root,'a3'],intent:'proposal'}),root);
 const map=questionsByPosition([proposal,unresolved],moves);assert.deepEqual(map.get(root.join(' '))?.map(item=>item.id),['proposal','error']);
});
test('Off suppresses automatic text while preserving positions for manual questions',()=>{
 const rows=gameMoveCoaching(moves,'b',book,new Map(),[],'none');assert.equal(rows.length,moves.length);assert.ok(rows.every(row=>!row.opening&&!row.comment));
 const note:TimelineComment={index:5,key:moves.slice(0,6).join(' '),san:moves[5],text:'Checked commentary.'};
 const detailed=gameMoveCoaching(moves,'b',null,new Map(),[note],'heavy');assert.equal(detailed[5].comment,note);
});
test('a question is rendered below its own move and before the reply, with an independent board marker',()=>{
 const entries=gameMoveCoaching(moves.slice(0,6),'w',book,new Map(),[],'light').slice(4).map(entry=>({...entry,body:createElement('p',null,'Move note'),questions:entry.ply===5?createElement('p',null,'Question about the White move'):undefined}));
 const html=renderToStaticMarkup(createElement(CoachMovePair,{number:3,entries,currentPly:6,onSelect:()=>{}}));assert.ok(html.indexOf('White move 3')<html.indexOf('Question about the White move'));assert.ok(html.indexOf('Question about the White move')<html.indexOf('Black move 3'));
 assert.equal((html.match(/aria-current="step"/g)??[]).length,1);assert.match(html,/On board/);assert.doesNotMatch(html,/Past position|Earlier answer/);
});
