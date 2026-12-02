import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StockfishAnalysis } from '../src/stockfish';
import { replay } from '../src/game';
import type { Observation } from '../src/analysis';

test('disposing during an unused handshake is handled; awaited engine failures still reject',async()=>{
  const OriginalWorker = globalThis.Worker;
  let terminations = 0;
  class PendingWorker {
    postMessage() { /* Deliberately leave the UCI handshake pending. */ }
    terminate() { terminations++; }
  }
  globalThis.Worker = PendingWorker as unknown as typeof Worker;
  try {
    const root:Observation = {key:'',fen:replay([]).fen(),depth:16,terminal:false,
      lines:[{move:'e2e4',pv:['e2e4'],depth:16,score:{kind:'cp',value:20}}]};
    const analyst = new StockfishAnalysis();
    const assessment = await analyst.assess([],'e4',root);
    assert.equal(assessment.move,'e2e4');
    root.lines.unshift({move:'d2d4',pv:['d2d4'],depth:16,score:{kind:'cp',value:30}});
    const secondChoice=await analyst.assess([],'e4',root);
    assert.equal(secondChoice.played,root.lines[1]);
    analyst.dispose();
    // Node's test runner fails on an unhandled ready rejection on the next turn.
    await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(terminations,1);
    const opponent = new StockfishAnalysis({role:'opponent',strength:1500});
    const move = opponent.choose(['e4']);
    opponent.dispose();
    await assert.rejects(move,/Analysis cancelled/);
    assert.equal(terminations,2);
  } finally { globalThis.Worker = OriginalWorker; }
});
