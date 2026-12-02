import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { MoveHistory } from '../src/MoveHistory';
import { createGame, humanMove, opponentMove, opponentRequest, positionStatus, replay,
  restoreGame, takeBack } from '../src/game';

test('human moves enforce legality and turn ownership', () => {
  const game = createGame('w', 1200);
  assert.equal(humanMove(game, 'e2', 'e5'), game);
  assert.equal(humanMove(game, 'e7', 'e5'), game);
  const moved = humanMove(game, 'e2', 'e4');
  assert.deepEqual(moved.moves, ['e4']);
  assert.equal(humanMove(moved, 'd2', 'd4'), moved);
  const request = opponentRequest(moved)!;
  const reply = opponentMove(moved, { ...request, move: 'e5' });
  assert.deepEqual(reply.moves, ['e4', 'e5']);
  assert.equal(opponentMove(reply, { ...request, move: 'd5' }), reply);
});

test('rejects stale results after restart, takeback and a different position', () => {
  const moved = humanMove(createGame('w', 1200), 'e2', 'e4');
  const result = { ...opponentRequest(moved)!, move: 'e5' };
  const fresh = createGame('w', 1200);
  assert.equal(opponentMove(fresh, result), fresh);
  const undone = takeBack(moved);
  const replayed = humanMove(undone, 'e2', 'e4');
  assert.equal(replay(replayed.moves).fen(), result.fen);
  assert.equal(opponentMove(replayed, result), replayed);
  assert.equal(opponentMove(moved, { ...result, fen: 'wrong' }), moved);
  assert.equal(opponentMove(moved, { ...result, move: 'Qa9' }), moved);
});

test('takeback returns to the human turn, including a pending computer reply', () => {
  const game = { ...createGame('w', 1200), moves: ['e4', 'e5', 'Nf3', 'Nc6'] };
  assert.deepEqual(takeBack(game).moves, ['e4', 'e5']);
  assert.deepEqual(takeBack({ ...game, moves: ['e4', 'e5', 'Nf3'] }).moves, ['e4', 'e5']);
  assert.deepEqual(takeBack({ ...game, human: 'b' }).moves, ['e4', 'e5', 'Nf3']);
});

test('castling, en passant, capture and underpromotion preserve complete move history', () => {
  const castle = { ...createGame('w', 1200), moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] };
  const castled = humanMove(castle, 'e1', 'g1');
  assert.equal(castled.moves.at(-1), 'O-O');
  assert.equal(replay(castled.moves).get('f1')?.type, 'r');
  const ep = { ...createGame('w', 1200), moves: ['e4', 'a6', 'e5', 'd5'] };
  const captured = humanMove(ep, 'e5', 'd6');
  assert.equal(replay(captured.moves).get('d5'), undefined);
  assert.equal(replay(captured.moves).get('d6')?.color, 'w');
  const promote = { ...createGame('w', 1200), moves: ['a4', 'h5', 'a5', 'h4', 'a6', 'h3', 'axb7', 'hxg2'] };
  const promoted = humanMove(promote, 'b7', 'a8', 'n');
  assert.equal(replay(promoted.moves).get('a8')?.type, 'n');
  assert.match(promoted.moves.at(-1)!, /=N/);
});

test('game endings have accurate status and block further play', () => {
  const game = { ...createGame('w', 1200), moves: ['f3', 'e5', 'g4', 'Qh4#'] };
  const chess = replay(game.moves);
  assert.equal(positionStatus(chess, 'w'), 'Checkmate. The computer wins.');
  assert.equal(positionStatus(chess, 'b'), 'Checkmate. You win!');
  assert.equal(humanMove(game, 'a2', 'a3'), game);
  assert.equal(opponentRequest(game), null);
  assert.equal(positionStatus(new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1'), 'w'), 'Draw by stalemate.');
  assert.equal(positionStatus(new Chess('7k/8/8/8/8/8/8/K7 w - - 0 1'), 'w'), 'Draw by insufficient material.');
  assert.equal(positionStatus(replay(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']), 'w'), 'Draw by threefold repetition.');
});

test('saved games restore history and repetition but reject invalid or post-game moves', () => {
  const game = { ...createGame('b', 500), moves: ['e4', 'e5', 'Nf3', 'Nc6'] };
  const restored = restoreGame(JSON.stringify(game));
  assert.deepEqual(restored.moves, game.moves);
  assert.notEqual(restored.id, game.id);
  assert.equal(replay(restored.moves).fen(), replay(game.moves).fen());
  for (const bad of ['{', '{}', JSON.stringify({ ...game, strength: 499 }), JSON.stringify({ ...game, moves: ['e5'] }),
    JSON.stringify({ ...game, moves: ['f3', 'e5', 'g4', 'Qh4#', 'a3'] })]) {
    assert.throws(() => restoreGame(bad));
  }
});

test('move history handles empty, odd and even plies without inventing moves', () => {
  const render = (moves: string[]) => renderToStaticMarkup(createElement(MoveHistory, { moves }));
  assert.match(render([]), /No moves yet\./);
  assert.match(render(['e4']), /class="latest-move"><button[^>]*>e4/);
  assert.match(render(['e4']), /—/);
  assert.match(render(['e4', 'e5']), /class="latest-move"><button[^>]*>e5/);
  assert.equal((render(['e4', 'e5', 'Nf3']).match(/latest-move/g) ?? []).length, 1);
});
