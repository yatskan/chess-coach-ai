// Local builder presentation draft, reviewed; factual game data supplied by the app.

import type {FC} from 'react';
export const OpeningGameCard: FC<{
  game: {
    id: string;
    white: string;
    black: string;
    date: string;
    event: string;
    result: string;
    source: string;
  };
  note: string;
  onStudy: () => void;
}> = ({ game, note, onStudy }) => {
  return (
    <article className="opening-game-card">
      <strong>{game.white} vs {game.black}</strong>
      <small>
        {game.event} • {game.date.slice(0,4)} • {game.result}
      </small>
      <p>{note}</p>
      <button type="button" className="study-action" onClick={onStudy}>
        Study this game
      </button>
      <a href={game.source} target="_blank" rel="noreferrer">
        Game source
      </a>
    </article>
  );
};
