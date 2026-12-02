import type { Color } from 'chess.js';
import { useEffect, useState } from 'react';
import { formatScore, whiteShare, type Observation } from './analysis';

export function EvalBar({ observation, human, error }: { observation?: Observation; human: Color; error: string }) {
  const score = observation?.lines[0]?.score;
  const [lastShare, setLastShare] = useState(50);
  const share = score ? whiteShare(score, observation?.lines[0]?.wdl) : lastShare;
  useEffect(() => { if (score) setLastShare(share); }, [score, share]);
  const label = score ? formatScore(score) : error ? '—' : '…';
  const description = score ? `White evaluation ${label}, ${observation!.terminal ? 'game result' : `Stockfish depth ${observation!.depth}`}` : error || 'Analyzing position';
  return <div className={`eval-bar ${human === 'b' ? 'black-below' : ''} ${score ? '' : 'eval-pending'}`} role="img" aria-label={description} title={description} data-state={score ? 'ready' : error ? 'error' : 'loading'}>
    <div className="eval-white" style={{ height: `${share}%` }} />
    <span className="eval-value">{label}</span>
  </div>;
}
