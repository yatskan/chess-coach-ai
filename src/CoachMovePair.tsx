import type { ReactNode } from 'react';
import { Children } from 'react';

export type CoachMovePairProps = {
  number: number;
  entries: readonly {
    key: string;
    ply: number;
    san: string;
    body: ReactNode;
    questions?: ReactNode;
  }[];
  onSelect: (ply: number) => void;
  currentPly?: number;
};

export const CoachMovePair = ({ number, entries, onSelect, currentPly }: CoachMovePairProps) => {
  const hasContent = (content: ReactNode) => Children.toArray(content).length > 0;
  const coached = entries.filter(entry=>hasContent(entry.body) || hasContent(entry.questions));
  if(!coached.length)return null;

  return (
    <section className="coach-move-pair-group" aria-label={`Move ${number} coaching`} data-move-number={number}>
      <h3 className="coach-round-title">Move {number}</h3>
      <div className="coach-round-entries">
        {coached.map((entry) => (
          <article
            key={entry.key}
            className="coach-half-move"
            data-ply={entry.ply}
            aria-label={`${entry.ply % 2 ? 'White' : 'Black'} move ${number}`}
            data-side={entry.ply % 2 ? 'w' : 'b'}
          >
            <header className="coach-half-heading">
              <button
                type="button"
                className={entry.body ? "coach-timeline-move coach-move-link" : "coach-timeline-move"}
                onClick={() => onSelect(entry.ply)}
                aria-current={entry.ply === currentPly ? "step" : undefined}
                aria-label={`${number}${entry.ply % 2 ? '.' : '…'} ${entry.san}`}
              >
                {`${number}${entry.ply % 2 ? '.' : '…'} ${entry.san}`}
              </button>
              <span className="coach-mover">{entry.ply % 2 ? 'White' : 'Black'}</span>
              {entry.ply === currentPly && <span className="coach-board-position">On board</span>}
            </header>
            {hasContent(entry.body) && (
              <div className="coach-message coach-automatic-note">
                {entry.body}
              </div>
            )}
            {hasContent(entry.questions) && (
              <div className="coach-move-questions">
                {entry.questions}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
};
