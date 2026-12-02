import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DemonstrationButton} from '../src/DemonstrationButton';
import {CoachVariations} from '../src/CoachVariations';
import {demonstrationLabel,coachDemonstration,openedDemonstration} from '../src/coachDemonstration';
import {studyVariations} from '../src/variations';
import {replay} from '../src/game';
import type {MoveAssessment} from '../src/analysis';

function context(){
  const moves=['f3','e5','g4'],beforeFen=replay(moves.slice(0,-1)).fen();
  const assessment:MoveAssessment={key:moves.join(' '),beforeFen,afterFen:replay(moves).fen(),mover:'w',move:'g2g4',
    best:{key:'f3 e5',fen:beforeFen,depth:16,terminal:false,lines:[{depth:16,move:'e2e4',pv:['e2e4'],score:{kind:'cp',value:0}}]},
    played:{depth:16,move:'g2g4',pv:['g2g4','d8h4'],score:{kind:'mate',winner:'b',moves:1}}};
  return {moves,assessment,book:null,human:'w' as const};
}

test('the action names the response it opens, including an automatic hint reveal',()=>{
  const ctx=context(),hint=coachDemonstration(ctx,'why?')!;
  assert.equal(demonstrationLabel(hint),'Show Black’s response');
  const opponentError=coachDemonstration({...ctx,human:'b'},'why?')!;
  assert.equal(demonstrationLabel(opponentError),'Review the continuation');
  const opened=openedDemonstration(hint);assert.equal(opened.moves.at(-1),'Qh4#');
  const solution=coachDemonstration(ctx,'show the line')!;
  assert.equal(demonstrationLabel(solution),'Compare the stronger move');
  assert.equal(demonstrationLabel(coachDemonstration(ctx,'why? just a hint')!),'Replay on the board');
});

test('engine continuations keep their semantic label instead of becoming opening main lines',()=>{
  const lines=studyVariations(openedDemonstration(coachDemonstration(context(),'why?')!));
  assert.equal(lines[0].label,'Suggested continuation');
  const html=renderToStaticMarkup(createElement(CoachVariations,{lines,activeLine:'main',ply:3,onSelect:()=>{}}));
  assert.match(html,/Suggested continuation/);assert.doesNotMatch(html,/Main variation|Main line/);
  const explicit=renderToStaticMarkup(createElement(CoachVariations,{lines:[{...lines[0],label:'Reviewed opening reference'}],activeLine:'main',ply:3,onSelect:()=>{}}));
  assert.match(explicit,/Reviewed opening reference/);
});

test('the demonstration toggle clearly offers to return when its line is open',()=>{
  const props={label:'Show White’s response',onClick:()=>{}};
  assert.match(renderToStaticMarkup(createElement(DemonstrationButton,props)),/>Show White’s response</);
  const active=renderToStaticMarkup(createElement(DemonstrationButton,{...props,active:true}));
  assert.match(active,/aria-pressed="true"/);assert.match(active,/>Return to game</);
});
