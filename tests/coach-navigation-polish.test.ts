import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {historyStep} from '../src/historyKeys';
import {inspectTactic,tacticSummary} from '../src/tacticalEvidence';
import {guideOverview} from '../src/guideNarration';
import {CoachGuide} from '../src/CoachGuide';
import type {MoveAssessment} from '../src/analysis';
import type {Exploration} from '../src/exploration';

const key=(key:string,changes:Partial<KeyboardEvent>={})=>({key,altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,defaultPrevented:false,isComposing:false,...changes});
const target=(matches:(selector:string)=>boolean)=>({closest:(selector:string)=>matches(selector) ? {}:null}) as unknown as Element;

test('history keys ignore typing, custom control descendants, modifiers and consumed events',()=>{
  assert.equal(historyStep(key('ArrowLeft'),null),-1);
  assert.equal(historyStep(key('ArrowRight'),null),1);
  assert.equal(historyStep(key('ArrowUp'),null),null);
  assert.equal(historyStep(key('ArrowRight'),target(()=>true)),null);
  for(const flag of ['altKey','ctrlKey','metaKey','shiftKey','defaultPrevented','isComposing'])assert.equal(historyStep(key('ArrowRight',{[flag]:true}),null),null);
  const square=target(selector=>selector==='[data-square]');
  assert.equal(historyStep(key('ArrowLeft'),square),null);
  assert.equal(historyStep(key('ArrowLeft'),square,true),-1);
});

test('the default explanation is a short verified idea; distant capture/score details remain optional',()=>{
  // Synthetic position with a genuine absolute pin, not a reconstruction of a private game.
  const beforeFen='4k3/1p1n1p1p/4p3/8/B2NN3/8/4Q3/2K5 b - - 0 13';
  const board=new Chess(beforeFen);board.move('h6');const afterFen=board.fen();
  const assessment:MoveAssessment={key:'synthetic',beforeFen,afterFen,mover:'b',move:'h7h6',
    best:{key:'root',fen:beforeFen,depth:20,terminal:false,lines:[{move:'b7b5',pv:['b7b5'],depth:20,score:{kind:'cp',value:-80}}]},
    played:{move:'h7h6',pv:['h7h6','d4e6','f7e6'],depth:20,score:{kind:'cp',value:100}}};
  const facts=inspectTactic(assessment)!;assert.ok(facts);
  const brief=tacticSummary(facts,'w');
  assert.match(brief,/14.Nxe6/);assert.match(brief,/knight on d7 is pinned.*bishop on a4/);
  assert.ok(brief.split(/\s+/).length<=55);
  assert.doesNotMatch(brief,/23.Qxa6|By the end|White’s perspective|One engine line|verify the score difference/);
  const full='Full evidence and comparison retained here.';
  // A stored presentation snapshot retains its concise/full split; an unrelated
  // synthetic root cannot request a fresh game-path explanation.
  const legacy={teaching:{mode:'consequence',assessment,human:'w',moves:[]},overview:brief,details:full} as unknown as Exploration;
  assert.deepEqual(guideOverview(legacy),{overview:brief,details:full});
  const html=renderToStaticMarkup(createElement(CoachGuide,{title:'Example',overview:brief,details:full,stepText:'',step:0,total:2,onPrevious:()=>{},onNext:()=>{},onClose:()=>{}}));
  assert.match(html,/<details class="coach-details"><summary>More detail<\/summary>/);
  assert.doesNotMatch(html,/<details[^>]* open/);
  assert.match(html,/Full evidence and comparison/);
});
