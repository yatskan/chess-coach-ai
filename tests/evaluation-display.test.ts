import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EvalBar } from '../src/EvalBar';
import { whiteShare, type Observation } from '../src/analysis';

test('+1.6 occupies approximately 64%, not the near-end self-play WDL fill', () => {
  const observation: Observation = { key: '', fen: '', depth:16, terminal:false, lines:[{
    score:{kind:'cp',value:160}, depth:16, move:'e2e4', pv:['e2e4'], wdl:[900,100,0],
  }] };
  const markup = renderToStaticMarkup(createElement(EvalBar, {observation,human:'w',error:''}));
  const height = Number(/height:([\d.]+)%/.exec(markup)![1]);
  assert.ok(height > 64 && height < 65);
  assert.match(markup, /\+1\.6/);
  assert.ok(Math.abs(whiteShare({kind:'cp',value:160}) + whiteShare({kind:'cp',value:-160}) - 100) < 1e-10);
  assert.equal(whiteShare({kind:'cp',value:0}), 50);
  assert.ok(whiteShare({kind:'cp',value:1000}) < 100);
  assert.equal(whiteShare({kind:'mate',winner:'w',moves:3}), 100);
});
