import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opponentProfile } from '../src/stockfish';

test('native supported ratings use the requested UCI Elo, never the toy search', () => {
  for (const strength of [1320, 1500, 2000, 2500]) {
    const profile = opponentProfile(strength);
    assert.equal(profile.limited, true);
    assert.equal(profile.elo, strength);
    assert.equal(profile.nodes, null);
    assert.ok(profile.movetime! >= 1000);
  }
});
test('below-native settings use distinct bounded effort, never silently clamp to 1320', () => {
  const low = opponentProfile(500); const middle = opponentProfile(1000); const upper = opponentProfile(1300);
  assert.equal(low.elo, null); assert.equal(low.limited, false);
  assert.ok(low.nodes! < middle.nodes! && middle.nodes! < upper.nodes!);
  assert.throws(() => opponentProfile(2500, {min:1320,max:2000}));
});
