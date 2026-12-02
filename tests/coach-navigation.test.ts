import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {coachMovePly,CoachText} from '../src/CoachText';
import {arrowPath,squareCenter,TacticOverlay} from '../src/TacticOverlay';
import {coachDemonstration,openedDemonstration} from '../src/coachDemonstration';
import {CoachGuide} from '../src/CoachGuide';
import {replay} from '../src/game';
import type {MoveAssessment} from '../src/analysis';

function longContext() {
  // Public opening moves and synthetic scores, not a user's private game or claimed engine result.
  const line=['e4','e5','Nf3','Nc6','Bc4','Bc5','O-O','Nf6','d3','d6','Nc3','O-O','h3','h6','a3','a6','Ba2','Ba7','Be3','Be6'];
  const moves=['e4'],beforeFen=replay([]).fen();
  const after=replay(line),pv=after.history({verbose:true}).map(move=>move.lan);
  const assessment:MoveAssessment={key:'e4',beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'e2e4',
    best:{key:'',fen:beforeFen,terminal:false,depth:16,lines:[{move:'d2d4',pv:['d2d4','d7d5'],depth:16,score:{kind:'cp',value:0}}]},
    played:{move:'e2e4',pv,depth:16,score:{kind:'cp',value:-300}}};
  return {moves,assessment,book:null,human:'w' as const,line};
}

test('Show me opens the entire available main line beyond sixteen plies; an explicit hint remains private',()=>{
  const context=longContext();
  assert.equal(coachDemonstration(context,'why?'),null);
  const opened=coachDemonstration(context,'show the continuation')!;
  assert.deepEqual(opened.moves,context.line);assert.equal(opened.start,1);
  assert.equal(opened.teaching?.mode,'consequence');
  const noSpoilers=coachDemonstration(context,'just a hint, no spoilers')!;
  assert.equal(openedDemonstration(noSpoilers),noSpoilers);
  const alternative=coachDemonstration(context,'show the best move')!;
  assert.deepEqual(alternative.alternatives?.[0],context.line);
});

test('numbered and unique SAN resolve to the supplied legal variation without guessing ambiguous squares',()=>{
  const moves=['e4','e5','Nf3','Nc6','Bb5','a6','Ba4','Nf6','O-O','Be7','Re1','b5','Bb3','d6','c3','O-O','h3','Nb8','d4'];
  const text='One line is 4...Nf6 and 10.d4.';
  assert.equal(coachMovePly(text,text.indexOf('Nf6'),'Nf6',moves),8);
  assert.equal(coachMovePly(text,text.indexOf('d4'),'d4',moves),19);
  assert.equal(coachMovePly('Target d4',7,'d4',moves),undefined);
  assert.equal(coachMovePly('Try Nf3',4,'Nf3',moves),3);
  assert.equal(coachMovePly('2...Nf3',4,'Nf3',moves),undefined);
  const html=renderToStaticMarkup(createElement(CoachText,{text:'2.Nf3 and 2...Nc6',moves,onMove:()=>{}}));
  assert.match(html,/button[^>]*Show position after 2.Nf3/);
  assert.match(html,/button[^>]*Show position after 2...Nc6/);
});

test('guide lists every variation move, uses local progress and does not duplicate a hint',()=>{
  const context=longContext(),demo=coachDemonstration(context,'show the continuation')!;
  const html=renderToStaticMarkup(createElement(CoachGuide,{title:demo.title,overview:'Same hint',stepText:'Same hint',moves:demo.moves,startPly:demo.start,step:demo.start,total:demo.moves.length,onNavigate:()=>{},onNext:()=>{},onPrevious:()=>{},onClose:()=>{}}));
  assert.equal((html.match(/Same hint/g)??[]).length,1);
  assert.match(html,/Step 0 of 19/);
  assert.equal((html.match(/aria-label="Variation position after/g)??[]).length,19);
  assert.match(html,/Variation position after 10...Be6/);
  assert.match(html,/Return to game/);assert.doesNotMatch(html,/>Show me</);
});

test('knight paths have an orthogonal two-square then one-square elbow in every direction and orientation',()=>{
  for(const orientation of ['w','b'] as const)for(const to of ['c3','c5','d2','d6','f2','f6','g3','g5'] as const) {
    const from=squareCenter('e4',orientation),target=squareCenter(to,orientation);
    const path=arrowPath(from,target,true);
    const coords=[...path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(item=>[Number(item[1]),Number(item[2])]);
    assert.equal(coords.length,3);
    assert.equal(Math.abs(coords[1][0]-coords[0][0])+Math.abs(coords[1][1]-coords[0][1]),25);
    assert.ok(coords[1][0]===coords[0][0] || coords[1][1]===coords[0][1]);
    assert.ok(coords[2][0]===coords[1][0] || coords[2][1]===coords[1][1]);
    assert.ok(Math.abs(Math.hypot(target.x-coords[2][0],target.y-coords[2][1])-5.8)<1e-8);
  }
  assert.equal(arrowPath({x:1,y:1},{x:1,y:1},true),'');
  const html=renderToStaticMarkup(createElement(TacticOverlay,{orientation:'w',arrows:[{from:'g1',to:'f3'}],squares:[]}));
  assert.match(html,/<path[^>]*d="M81.25,93.75 L81.25,68.75 L74.55,68.75"/);
});
