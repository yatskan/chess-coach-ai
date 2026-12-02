import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CoachMovePair} from '../src/CoachMovePair';
const quiet=[{key:'white',ply:9,san:'Nc3',body:null,questions:[]},{key:'black',ply:10,san:'d5',body:null,questions:[null,false]}];
const render=(entries:Parameters<typeof CoachMovePair>[0]['entries'])=>renderToStaticMarkup(createElement(CoachMovePair,{number:5,entries,currentPly:10,onSelect:()=>{}}));
test('quiet moves create no duplicate rows in the coach feed',()=>{
 assert.equal(render(quiet),'');assert.equal(render([quiet[0]]),'');assert.equal(render([quiet[1]]),'');
});
test('a note or question shows only its own half-move with an exact navigation label',()=>{
 const white=render([{...quiet[0],body:createElement('p',null,'A developing move.')},quiet[1]]);
 assert.match(white,/5\. Nc3|A developing move/);assert.doesNotMatch(white,/5… d5/);
 const black=render([quiet[0],{...quiet[1],questions:createElement('p',null,'An answer about this move.')}]);
 assert.doesNotMatch(black,/5\. Nc3/);assert.match(black,/5… d5/);assert.match(black,/An answer about this move/);assert.match(black,/aria-current="step"/);
});
