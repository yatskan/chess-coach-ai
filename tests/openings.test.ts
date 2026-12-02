import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { replay } from '../src/game';
import { bookMoves, validateBook } from '../src/openings';

const data = validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json', import.meta.url), 'utf8')));

test('book icons are grounded in pinned, legally validated Lichess ECO lines', () => {
  const chess = replay(['e4','e5','Nf3','Nc6','Bc4']);
  const fen = chess.fen(); const history = chess.history();
  const books = bookMoves(chess, data);
  assert.equal(books.size, 5);
  assert.equal(books.get(4)!.source, 'https://github.com/lichess-org/chess-openings');
  assert.match(books.get(4)!.name, /Italian/);
  assert.equal(chess.fen(), fen); assert.deepEqual(chess.history(), history);
});

test('a retained opening name or merely legal move is not enough to call a move book', () => {
  const chess = replay(['e4','e5','Nf3','Nc6','Bc4']);
  const position = chess.fen().split(' ').slice(0,4).join(' ');
  const novelty = chess.moves({verbose:true}).find(move => data.positions[position]?.[move.lan] === undefined);
  assert.ok(novelty);
  const moves = [...chess.history(), novelty.san];
  assert.equal(bookMoves(replay(moves), data).has(moves.length - 1), false);
});

test('matching uses exact position/rights and supports transpositions rather than name carry-over', () => {
  const first = replay(['Nf3','d5','g3','Nf6','Bg2']);
  const second = replay(['g3','d5','Bg2','Nf6','Nf3']);
  assert.equal(first.fen().split(' ').slice(0,4).join(' '), second.fen().split(' ').slice(0,4).join(' '));
  // The histories differ; the same next recorded edge must still match after transposition.
  first.move('e6'); second.move('e6');
  assert.equal(bookMoves(first, data).has(5), true);
  assert.deepEqual(bookMoves(first, data).get(5), bookMoves(second, data).get(5));
  const noRights = new Chess('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1');
  noRights.move('e4');
  assert.equal(bookMoves(noRights, data).size, 0);
});

test('invalid opening provenance/data is rejected', () => {
  assert.throws(() => validateBook({version:1, source:'guessed'}));
  assert.throws(() => validateBook({...data, revision:'master'}));
});
