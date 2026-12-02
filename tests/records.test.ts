import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { createGame, replay } from '../src/game';
import { archiveGame, ARCHIVE_KEY, gamePgn } from '../src/records';

test('PGN preserves the played game, side names and actual result without invented ratings', () => {
  const game = { ...createGame('w', 1200), moves: ['e4', 'e5', 'Nf3', 'Nc6'] };
  const pgn = gamePgn(game);
  const loaded = new Chess();
  loaded.loadPgn(pgn);
  assert.deepEqual(loaded.history(), game.moves);
  assert.equal(loaded.fen(), replay(game.moves).fen());
  assert.equal(loaded.getHeaders().White, 'You');
  assert.equal(loaded.getHeaders().Result, '*');
  assert.doesNotMatch(pgn, /WhiteElo|BlackElo/);
  assert.match(gamePgn({ ...game, moves: ['f3', 'e5', 'g4', 'Qh4#'] }), /\[Result "0-1"\]/);
});

test('archiving preserves previous games and their complete move records', () => {
  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
  const first = { ...createGame('w', 500), moves: ['e4', 'e5'] };
  const second = { ...createGame('b', 1500), moves: ['d4'] };
  archiveGame(first, storage);
  const previous = JSON.parse(store.get(ARCHIVE_KEY)!)[0];
  archiveGame(second, storage);
  const archive = JSON.parse(store.get(ARCHIVE_KEY)!);
  assert.equal(archive.length, 2);
  assert.deepEqual(archive[0], previous);
  assert.deepEqual(archive[1].game.moves, ['d4']);
  const loaded = new Chess(); loaded.loadPgn(archive[0].pgn);
  assert.deepEqual(loaded.history(), first.moves);
  archiveGame(createGame('w', 1200), storage);
  assert.equal(JSON.parse(store.get(ARCHIVE_KEY)!).length, 2);
});

test('corrupt archives and failed writes report failure rather than discarding records', () => {
  const game = { ...createGame('w', 500), moves: ['e4'] };
  assert.throws(() => archiveGame(game, { getItem: () => '{}', setItem: () => assert.fail('Must not overwrite corrupt archive') }));
  assert.throws(() => archiveGame(game, { getItem: () => '[]', setItem: () => { throw new Error('Quota exceeded'); } }));
  assert.deepEqual(game.moves, ['e4']);
});
