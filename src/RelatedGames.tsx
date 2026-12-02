import { useMemo } from 'react';
import { findRelatedGames,type RelatedGame,type StudyGame } from './studyGames';
export function RelatedGames({moves,games,loaded,error,onShow}:{moves:readonly string[];games:StudyGame[];loaded:boolean;error:string;onShow:(match:RelatedGame)=>void}) {
  const matches=useMemo(()=>findRelatedGames(moves,games),[moves,games]);
  if(!loaded) return <p role="status">Looking through the local game collection…</p>;
  if(error) return <p role="status">{error}</p>;
  if(!matches.length) return <p>No close match in the {games.length}-game local collection. I won’t substitute an unrelated game. Live Lichess search isn’t connected yet.</p>;
  return <div className="related-games">{matches.map(match=><article className="related-game" key={match.game.id}>
    <p>I found {match.exact ? 'the same position' : 'a related pawn structure'} in {match.game.white} – {match.game.black} ({match.game.date.slice(0,4)}). Would you like to look at it together?</p>
    <small>{match.relation} {match.game.event} · {match.game.result}</small>
    <div className="coach-actions"><button type="button" onClick={()=>onShow(match)}>Show me</button><a href={match.game.source} target="_blank" rel="noreferrer">Game source</a></div>
  </article>)}</div>;
}
