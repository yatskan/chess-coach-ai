import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement,Fragment} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CoachModeControl} from '../src/CoachModeControl';
import {GameSetup} from '../src/GameSetup';
import {createGame} from '../src/game';
import {historyStep} from '../src/historyKeys';
import {openingNarrative} from '../src/openingNarrative';
import {openingDiscussion} from '../src/openingCoach';
import {openingLesson} from '../src/openingLessons';
import {validateBook} from '../src/openings';

const noop=()=>{};
const props={game:null,side:'w' as const,strength:1200,showEval:true,showAnnotations:true,pieceStyle:'classic' as const,
 onSide:noop,onStrength:noop,onShowEval:noop,onShowAnnotations:noop,onPieceStyle:noop,onStart:noop,onTakeBack:noop,onNewGame:noop,onExport:noop,onAnalyze:noop,coachMode:'light' as const,onCoachMode:noop};
// Use the existing reviewed curriculum, not a stored learner game.
const italian=openingLesson(['e4','e5','Nf3','Nc6','Bc4'])!.line;
const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));

test('compact and settings controls expose the same named choices with independent description IDs',()=>{
 const html=renderToStaticMarkup(createElement(Fragment,null,
  createElement(CoachModeControl,{value:'light',onChange:noop,compact:true}),
  createElement(CoachModeControl,{value:'heavy',onChange:noop})));
 assert.equal((html.match(/role="radiogroup"/g)??[]).length,2);
 for(const label of ['Off','Light','Detailed'])assert.equal((html.match(new RegExp(`role="radio" aria-label="${label}"`,'g'))??[]).length,2);
 const ids=Array.from(html.matchAll(/aria-describedby="([^"]+)"/g),match=>match[1]);assert.equal(new Set(ids).size,2);
 for(const id of ids)assert.ok(html.includes(`id="${id}"`));
 assert.equal((html.match(/aria-checked="true" tabindex="0"/g)??[]).length,2);
 assert.doesNotMatch(html,/<select/);assert.match(html,/Hints at important moments/);assert.match(html,/Explain each move as you play/);
});
test('first-game preferences keep side/strength and Play while running-game preferences contain only live settings',()=>{
 const fresh=renderToStaticMarkup(createElement(GameSetup,props));
 assert.match(fresh,/Difficulty/);assert.match(fresh,/>Play<svg/);assert.match(fresh,/Coach involvement/);
 assert.doesNotMatch(fresh,/Game setup|Play as|Done|Toggle piece style/);
 const live=renderToStaticMarkup(createElement(GameSetup,{...props,game:createGame('w',1200)}));
 assert.doesNotMatch(live,/Difficulty|>Play<|Your color/);assert.match(live,/Move annotations/);assert.match(live,/Coach involvement/);
});
test('coaching radio arrows cannot also move through board history',()=>{
 const event={key:'ArrowRight',altKey:false,ctrlKey:false,metaKey:false,shiftKey:false,defaultPrevented:false,isComposing:false};
 const target={closest:(selector:string)=>selector.includes('[role="radiogroup"]')?{}:null} as unknown as Element;
 assert.equal(historyStep(event,target),null);
});
test('opening conversation introduces transitions and uses the current move when the family stays the same',()=>{
 const comments=Array.from({length:5},(_,index)=>openingNarrative(italian.slice(0,index+2),'w').join(' '));
 assert.match(comments[0],/We have an Open Game/);
 assert.match(comments[1],/with Nf3, we move into the King’s Knight Opening/);
 assert.match(comments[2],/answers the attack on e5 with \.\.\.Nc6/);assert.doesNotMatch(comments[2],/King’s Knight Opening/);
 assert.match(comments[3],/With Bc4, we now have what’s called the Italian Game/);assert.match(comments[3],/f7/);
 assert.match(comments[4],/Bc5 develops.*f2/);assert.doesNotMatch(comments[4],/Italian Game/);
 assert.doesNotMatch(comments.join(' '),/This position belongs|family/);
});
test('opening context uses history afresh and keeps Black’s student perspective',()=>{
 assert.match(openingNarrative(italian.slice(0,4),'b').join(' '),/watch where White puts/);
 assert.doesNotMatch(openingNarrative(italian.slice(0,4),'b').join(' '),/You can now choose/);
 const ruy=openingNarrative(['e4','e5','Nf3','Nc6','Bb5'],'w').join(' ');
 assert.match(ruy,/Ruy Lopez/);assert.doesNotMatch(ruy,/Italian/);
 assert.match(openingNarrative(italian.slice(0,3),'w').join(' '),/King’s Knight Opening/);
 assert.deepEqual(openingNarrative([],'w'),[]);
});
test('live opening discussion includes the narrative once and retains the optional detailed lesson',()=>{
 for(let ply=2;ply<=6;ply++){
  const path=italian.slice(0,ply),discussion=openingDiscussion(path,'w',book)!;
  assert.ok(discussion);assert.deepEqual(discussion.summary,openingNarrative(path,'w'));
  assert.ok(discussion.topics.some(topic=>topic.id==='plans'&&topic.explanation.length));
 }
});
