import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { guideNarration } from '../src/guideNarration';
import { CoachGuide } from '../src/CoachGuide';
import { replay } from '../src/game';
import type { MoveAssessment } from '../src/analysis';
import { createGame } from '../src/game';
import { explore } from '../src/exploration';
import { coachDemonstration } from '../src/coachDemonstration';

test('a requested demonstration immediately supplies coaching and changes its explanation with the board step',()=>{
  const demo=coachDemonstration({moves:['e4','e5','Nf3'],book:null},'what opening is this?')!;
  assert.match(demo.overview!,/attack e5/);
  const branch=explore(createGame('w',1200),demo,'question',null);
  assert.match(guideNarration(branch),/starting position/);
  assert.match(guideNarration({...branch,cursor:1}),/White played e4/);
  assert.match(guideNarration({...branch,cursor:3}),/White played Nf3/);
  const html=renderToStaticMarkup(createElement(CoachGuide,{title:demo.title,overview:demo.overview!,stepText:guideNarration(branch),step:0,total:demo.moves.length,onNext:()=>{},onPrevious:()=>{},onClose:()=>{}}));
  assert.match(html,/Coach demonstration/);assert.match(html,/starting position/);assert.match(html,/Step 0 of 5/);
});


test('a hint demonstration explains the target move rather than the preceding opponent reply',()=>{
  const moves=['f3','e5','g4'];const beforeFen=replay(moves.slice(0,-1)).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'g2g4',
    best:{key:'f3 e5',fen:beforeFen,depth:16,terminal:false,lines:[{move:'e2e4',pv:['e2e4'],depth:16,score:{kind:'cp',value:0}}]},
    played:{move:'g2g4',pv:['g2g4','d8h4'],depth:16,score:{kind:'mate',winner:'b',moves:1}}};
  const demo=coachDemonstration({moves,assessment,human:'w',book:null},'why was my move bad?')!;
  const branch=explore(createGame('w',1200),demo,'hint',null);
  assert.match(guideNarration(branch),/before 2.g4/);
  assert.doesNotMatch(guideNarration(branch),/Black played e5/);
  assert.match(guideNarration({...branch,cursor:3}),/g4 gives the computer a mating opportunity/);
  assert.doesNotMatch(guideNarration({...branch,cursor:3}),/Qh4/);
});
