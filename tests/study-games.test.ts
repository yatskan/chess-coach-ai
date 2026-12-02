import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateStudyGames,findRelatedGames } from '../src/studyGames';
import { replay } from '../src/game';
const raw=JSON.parse(readFileSync(new URL('../public/study-games.json',import.meta.url),'utf8'));
const games=validateStudyGames(raw);
test('local source games are attributed and legal; exact matches preserve side/rights',()=>{
  assert.equal(games.length,8);
  const moves=['e4','e5','Nf3','Nc6','Bb5'];const result=findRelatedGames(moves,games);
  assert.ok(result.some(match=>match.exact && /Nepomniachtchi/.test(match.game.white)));
  for(const match of result.filter(item=>item.exact)) {
    assert.equal(replay(match.game.moves.slice(0,match.ply)).fen().split(' ').slice(0,4).join(' '),replay(moves).fen().split(' ').slice(0,4).join(' '));
    assert.match(match.game.source,/\/blob\/[a-f0-9]{40}\//);
  }
  assert.deepEqual(findRelatedGames(['a4'],games),[]);
  assert.deepEqual(findRelatedGames(['a4','h5','a5','h4','a6','h3'],games),[]);
});
test('structural matches state their limited relation; malformed source data cannot be offered',()=>{
  const matches=findRelatedGames(['e4','e5','Nf3','Nc6','Bc4'],games);
  assert.ok(matches.some(match=>!match.exact));
  for(const match of matches.filter(item=>!item.exact)) {assert.ok(match.difference<=4);assert.match(match.relation,/tactics may differ/);}
  assert.throws(()=>validateStudyGames({version:1,games:[{...games[0],source:'javascript:alert(1)'}]}));
  assert.throws(()=>validateStudyGames({version:1,games:[{...games[0],moves:['e5']}]}));
});
