import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {coachReviewSettled,currentMoveRound,type TimelineComment} from '../src/coachMoveRound';
import {CoachMovePair} from '../src/CoachMovePair';
import {validateBook} from '../src/openings';
import type {Annotation} from '../src/analysis';
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
const catalog=JSON.parse(readFileSync(new URL('../public/opening-examples.json',import.meta.url),'utf8'));
const line:string[]=catalog.games.find((game:{id:string})=>game.id==='LtaxEabX').moves;
const noGrades=new Map<number,Annotation>();
const comment=(index:number):TimelineComment=>({index,key:line.slice(0,index+1).join(' '),san:line[index],text:'Checked move commentary.'});
test('Black’s reply preserves White’s opening explanation and its historical prefix in one full move',()=>{
 const before=currentMoveRound(line.slice(0,5),'w',book,noGrades,[],'light');
 const after=currentMoveRound(line.slice(0,6),'w',book,noGrades,[],'light');
 assert.deepEqual(before.map(entry=>entry.ply),[5]);assert.deepEqual(after.map(entry=>entry.ply),[5,6]);
 assert.deepEqual(after[0],before[0]);assert.match(after[0].opening!.summary.join(' '),/Italian Game/);assert.match(after[1].opening!.summary.join(' '),/Bc5 develops/);
 assert.deepEqual(after[0].moves,line.slice(0,5));assert.deepEqual(after[1].moves,line.slice(0,6));
});
test('pairing follows White/Black move numbers for either learner color, review, takeback and the next round',()=>{
 for(const human of ['w','b'] as const){
  assert.deepEqual(currentMoveRound(line.slice(0,6),human,book,noGrades,[],'heavy').map(entry=>entry.ply),[5,6]);
  assert.deepEqual(currentMoveRound(line.slice(0,5),human,book,noGrades,[],'light').map(entry=>entry.ply),[5]);
  assert.deepEqual(currentMoveRound(line.slice(0,7),human,book,noGrades,[],'light').map(entry=>entry.ply),[7]);
  assert.deepEqual(currentMoveRound(line.slice(0,4),human,book,noGrades,[],'light').map(entry=>entry.ply),[3,4]);
 }
 assert.deepEqual(currentMoveRound([], 'w',book,noGrades,[],'light'),[]);
});
test('a serious reply retains the earlier opening comment and uses its own verified warning',()=>{
 const grades=new Map<number,Annotation>([[5,{kind:'blunder',symbol:'??',label:'Blunder'}]]),warning=comment(5);
 const entries=currentMoveRound(line.slice(0,6),'w',book,grades,[warning],'light');
 assert.ok(entries[0].opening);assert.equal(entries[0].comment,undefined);assert.equal(entries[1].opening,null);assert.equal(entries[1].comment,warning);
 const ownError=new Map<number,Annotation>([[4,{kind:'mistake',symbol:'?',label:'Mistake'}]]);
 const retained=currentMoveRound(line.slice(0,6),'w',book,ownError,[comment(4)],'light');
 assert.deepEqual(retained.map(entry=>entry.ply),[5,6]);assert.equal(retained[0].opening,null);assert.ok(retained[1].opening);
});
test('Off stays silent and Light does not invent commentary for an ineligible half-move',()=>{
 const comments=[comment(4),comment(5)];assert.deepEqual(currentMoveRound(line.slice(0,6),'w',book,noGrades,comments,'none'),[]);
 assert.deepEqual(currentMoveRound(line.slice(0,6),'w',null,noGrades,[comments[0]],'light').map(entry=>entry.ply),[5]);
 const detailed=currentMoveRound(line.slice(0,6),'w',null,noGrades,comments,'heavy');assert.deepEqual(detailed.map(entry=>entry.ply),[5,6]);
 assert.deepEqual(detailed.map(entry=>entry.comment),comments);
});
test('group markup preserves side order and move-specific navigation without extra centering or empty groups',()=>{
 const entries=currentMoveRound(line.slice(0,6),'w',book,noGrades,[],'light').map(entry=>({...entry,body:createElement('p',null,entry.opening!.summary.join(' '))}));
 const html=renderToStaticMarkup(createElement(CoachMovePair,{number:3,entries,onSelect:()=>{}}));
 assert.match(html,/aria-label="Move 3 coaching"/);assert.ok(html.indexOf('White move 3')<html.indexOf('Black move 3'));
 assert.match(html,/3\. Bc4/);assert.match(html,/3… Bc5/);assert.match(html,/data-ply="5"/);assert.match(html,/data-ply="6"/);
 assert.equal(renderToStaticMarkup(createElement(CoachMovePair,{number:1,entries:[],onSelect:()=>{}})), '');
});

test('a new opening note waits for review and a finished note survives a deeper check',()=>{
 const moves=line.slice(0,5),pending=currentMoveRound(moves,'w',book,noGrades,[],'light',()=>false);
 assert.deepEqual(pending,[]);
 const finished=currentMoveRound(moves,'w',book,noGrades,[],'light',()=>true);
 assert.match(finished[0].opening!.title,/Italian/);
 assert.equal(coachReviewSettled(5,5,undefined,false),false);
 assert.equal(coachReviewSettled(5,5,'pending',false),false);
 assert.equal(coachReviewSettled(5,5,'pending',true),true);
 assert.equal(coachReviewSettled(5,5,'unavailable',false),true);
 assert.equal(coachReviewSettled(2,8,'pending',false),true);
});
