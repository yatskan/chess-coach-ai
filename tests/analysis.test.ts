import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { replay } from '../src/game';
import { analysisKey, annotateMove, annotationsFor, capturedBy, formatScore, parseInfo, terminalObservation, whiteShare, type MoveAssessment, type Observation, type Score } from '../src/analysis';

function observation(score: Score, second?: Score, depth = 12): Observation {
  return { key: '', fen: '', terminal: false, depth, lines: [
    { score, depth, move: 'e2e4', pv: ['e2e4'] },
    ...(second ? [{ score: second, depth, move: 'd2d4', pv: ['d2d4'] }] : []),
  ] };
}
const cp = (value: number): Score => ({ kind: 'cp', value });

test('normalizes UCI scores to White, preserves mate winner, ignores bounds', () => {
  const info = 'info depth 12 seldepth 18 multipv 1 score cp 145 nodes 1000 pv e7e5 g1f3';
  assert.deepEqual(parseInfo(info, 'b')?.line.score, cp(-145));
  assert.deepEqual(parseInfo(info, 'w')?.line.score, cp(145));
  assert.deepEqual(parseInfo('info depth 12 score mate 3 pv e7e5', 'b')?.line.score, { kind: 'mate', winner: 'b', moves: 3 });
  assert.deepEqual(parseInfo('info depth 12 score mate -2 pv e7e5', 'b')?.line.score, { kind: 'mate', winner: 'w', moves: 2 });
  assert.equal(parseInfo(info.replace('cp 145', 'cp 145 lowerbound'), 'b'), null);
  assert.equal(parseInfo(info.replace('cp 145', 'cp 145 upperbound'), 'b'), null);
  assert.equal(parseInfo('info string score cp 100', 'w'), null);
});

test('checkmate zero records a winner and draw states do not invent mate scores', () => {
  const path = ['f3', 'e5', 'g4', 'Qh4#'];
  const terminal = terminalObservation(replay(path), path)!;
  assert.deepEqual(terminal.lines[0].score, { kind: 'mate', winner: 'b', moves: 0 });
  assert.equal(formatScore(terminal.lines[0].score), '−M0');
  assert.equal(whiteShare(terminal.lines[0].score), 0);
  assert.equal(whiteShare(cp(0)), 50);
  assert.ok(whiteShare(cp(500)) > 50);
  assert.equal(terminalObservation(new Chess(), []), null);
  assert.deepEqual(terminalObservation(new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1'), [])!.lines[0].score, cp(0));
});

test('captures come from actual history, including en passant and captured promoted pieces', () => {
  assert.deepEqual(capturedBy(replay(['e4', 'd5', 'exd5', 'Qxd5'])), { w: ['p'], b: ['p'] });
  assert.deepEqual(capturedBy(replay(['e4', 'a6', 'e5', 'd5', 'exd6'])), { w: ['p'], b: [] });
  const history = ['a4', 'h5', 'a5', 'h4', 'a6', 'h3', 'axb7', 'hxg2', 'bxa8=Q', 'gxh1=Q', 'Qxh1'];
  const result = capturedBy(replay(history));
  assert.deepEqual(result.w, ['q', 'r', 'p']);
  assert.deepEqual(result.b, ['r', 'p']);
});

function assessment(playedCp = -200): MoveAssessment {
  const root = observation(cp(0)); root.depth = 16; root.lines[0].depth = 16;
  root.lines[0].move = 'd2d4'; root.fen = new Chess().fen();
  return { key: 'e4', beforeFen: root.fen, afterFen: replay(['e4']).fen(), mover: 'w', move: 'e2e4', best: root,
    played: { score: cp(playedCp), depth: 16, move: 'e2e4', pv: ['e2e4'] } };
}

test('researched chance-loss categories distinguish inaccuracies, ? mistakes and severe blunders', () => {
  for (const [cpLoss, symbol] of [[100, '?!'], [160, '?'], [200, '??']] as const) {
    const sample = assessment(-cpLoss);
    assert.equal(annotateMove(sample)?.symbol, symbol);
    sample.mover = 'b'; sample.played.score = cp(cpLoss);
    assert.equal(annotateMove(sample)?.symbol, symbol);
  }
  assert.equal(annotateMove(assessment(-50)), null);
});

test('a 1.6-pawn mistake is ? rather than a WDL-induced ??', () => {
  const sample = assessment(-160);
  sample.best.lines[0].wdl = [0,1000,0]; sample.played.wdl = [0,0,1000];
  assert.equal(annotateMove(sample)?.symbol, '?');
  assert.equal(annotateMove(sample)?.label, 'Mistake');
  assert.match(annotateMove(sample)!.detail!, /14\.3 winning-chance points/);
});

test('best moves cannot become mistakes because another search oscillates', () => {
  const sample = assessment(-600); sample.best.lines[0].move = sample.move;
  assert.equal(annotateMove(sample)?.symbol, '★');
});

test('ordinary winning captures and saturated evaluations do not receive subjective positive tags', () => {
  const sample = assessment(500); sample.best.lines[0] = { ...sample.best.lines[0], move: sample.move, score: cp(900) };
  sample.best.lines.push({ score: cp(500), depth: 16, move: 'd2d4', pv: ['d2d4'] });
  assert.equal(annotateMove(sample)?.symbol, '★');
  sample.best.lines[0].move = 'd2d4'; sample.best.lines[0].score = cp(1300); sample.played.score = cp(1100);
  assert.equal(annotateMove(sample), null);
});

function positiveAssessment(board: Chess, pv: string[], runnerUp: string, top: Score, alternative: Score): MoveAssessment {
  const beforeFen = board.fen(), mover = board.turn();
  const first = { depth: 16, score: top, move: pv[0], pv };
  const second = { depth: 16, score: alternative, move: runnerUp, pv: [runnerUp] };
  const root = analysisKey(board.history());
  const move = board.move(pv[0]);
  return {key: analysisKey(board.history()), beforeFen, afterFen: board.fen(), mover, move: move.lan,
    played: first, best: {key: root, fen: beforeFen, depth: 16, terminal: false, lines: [first, second]}};
}

test('a critical only move earns ! with a matching legal runner-up and a clear outcome gap', () => {
  const board = replay(['e4','e5','Nf3','Nc6','Bc4','d6','Nc3','Bg4','h3','Bh5','Nxe5','Bxd1']);
  const sample = positiveAssessment(board, ['c4f7','e8e7','c3d5'], 'e5f7',
    {kind:'mate',winner:'w',moves:2}, cp(-550));
  assert.equal(annotateMove(sample)?.symbol, '!');
  sample.best.lines[1].depth = 15;
  assert.equal(annotateMove(sample)?.symbol, '★');
});

test('a clearly stronger move can earn ! over an alternative that keeps some advantage', () => {
  const position = 'rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10';
  const sample = positiveAssessment(new Chess(position), ['c3b5','e7b4','b3b4','f8b4'], 'g5f6', cp(449), cp(146));
  assert.equal(annotateMove(sample)?.symbol, '!');
  assert.match(annotateMove(sample)!.detail!, /stronger position than Bxf6/);
  sample.best.lines[1].score = cp(300);
  assert.equal(annotateMove(sample)?.symbol, '★');
});

test('!! needs a sound accepted sacrifice and competitive alternatives for either color', () => {
  const cases = [
    {fen:'r3k3/5p2/8/8/2B5/5N2/8/4K3 w - - 0 1',pv:['c4f7','e8f7','f3g5'],alt:'c4d3',sign:1},
    {fen:'4k3/8/5n2/2b5/8/8/5P2/R3K3 b - - 0 1',pv:['c5f2','e1f2','f6g4'],alt:'c5d6',sign:-1},
  ];
  for (const {fen,pv,alt,sign} of cases) {
    const sample = positiveAssessment(new Chess(fen), pv, alt, cp(140*sign), cp(110*sign));
    assert.equal(annotateMove(sample)?.symbol, '!!');
    assert.match(annotateMove(sample)!.detail!, /Kxf[27] accepts the sacrifice/);
    sample.best.lines[1].score = cp(300*sign);
    assert.equal(annotateMove(sample)?.symbol, '★');
    sample.best.lines[1].score = cp(110*sign);
    sample.best.lines[0].pv = [pv[0], 'a1a8'];
    assert.equal(annotateMove(sample)?.symbol, '★');
  }
});

test('a legal mating sacrifice earns !! over a winning non-mate alternative for either color', () => {
  const positions = [
    {fen:'4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',pv:['b3b8','d7b8','d1d8'],alt:'b3c3',quiet:'d1d7',winner:'w',sign:1},
    {fen:'2kr4/ppp2ppp/1q6/4p3/4P1b1/4Q3/P2N1PPP/4KB1R b K - 0 16',pv:['b6b1','d2b1','d8d1'],alt:'b6c6',quiet:'d8d2',winner:'b',sign:-1},
  ] as const;
  for (const {fen,pv,alt,quiet,winner,sign} of positions) {
    const mate: Score = {kind:'mate',winner,moves:2};
    const sample = positiveAssessment(new Chess(fen), [...pv], alt, mate, cp(418*sign));
    assert.equal(annotateMove(sample)?.symbol, '!!');
    assert.match(annotateMove(sample)!.detail!, /Nxb[18] is forced\. Rd[18]# delivers mate/);
    sample.best.lines[1].score = mate;
    assert.equal(annotateMove(sample)?.symbol, '★');
    sample.best.lines[1].score = cp(418*sign);
    sample.best.lines[0].pv = [...pv.slice(0, 2), quiet];
    assert.equal(annotateMove(sample)?.symbol, '★');
  }
});

test('uncertain, unequal-depth or wrong-root evidence stays ungraded', () => {
  const sample = assessment(); sample.played.depth = 15;
  assert.equal(annotateMove(sample), null);
  sample.played.depth = 16; sample.best.depth = 15;
  assert.equal(annotateMove(sample), null);
  sample.best.depth = 16; sample.best.fen = 'wrong';
  assert.equal(annotateMove(sample), null);
});

test('mate creation uses the researched severity safeguards for already lost positions', () => {
  const sample = assessment(); sample.played.score = {kind:'mate',winner:'b',moves:2};
  assert.equal(annotateMove(sample)?.symbol, '??');
  sample.best.lines[0].score = cp(-800);
  assert.equal(annotateMove(sample)?.symbol, '?');
  sample.best.lines[0].score = cp(-1100);
  assert.equal(annotateMove(sample)?.symbol, '?!');
  sample.best.lines[0].score = {kind:'mate',winner:'b',moves:4};
  assert.equal(annotateMove(sample), null);
});

test('missing an established mating opportunity is a Miss, separate from ordinary mistakes', () => {
  const sample = assessment(); sample.best.lines[0].score = {kind:'mate',winner:'w',moves:4};
  for (const value of [1100,800,0,-200]) {
    sample.played.score = cp(value);
    assert.equal(annotateMove(sample)?.symbol, '×');
    assert.equal(annotateMove(sample)?.kind, 'miss');
  }
  sample.mover='b'; sample.best.lines[0].score={kind:'mate',winner:'b',moves:3};
  sample.played.score=cp(0); assert.equal(annotateMove(sample)?.symbol,'×');
  sample.played.score={kind:'mate',winner:'w',moves:2};
  assert.equal(annotateMove(sample)?.symbol,'??');
});

test('full history and exact positions gate annotations', () => {
  const sample = assessment(); sample.best.key = '';
  const map = new Map([['e4', sample]]);
  assert.equal(annotationsFor(['e4'], map).get(0)?.symbol, '??');
  assert.equal(annotationsFor(['d4'], map).size, 0);
  sample.afterFen = new Chess().fen();
  assert.equal(annotationsFor(['e4'], map).size, 0);
});
