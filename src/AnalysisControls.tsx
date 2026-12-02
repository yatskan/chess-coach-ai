
interface AnalysisControlsProps {
  cursor: number;
  moves: readonly string[];
  onNavigate: (ply: number) => void;
  onReturn: () => void;
}

export function AnalysisControls({
  cursor,
  moves,
  onNavigate,
  onReturn
}: AnalysisControlsProps) {
  const isFirst = cursor === 0;
  const isLast = cursor === moves.length;

  return (
    <section aria-label="Analysis controls">
      <div className="analysis-toolbar">
        <button type="button" onClick={onReturn}>Return to game</button>
      </div>

      <nav className="analysis-navigation">
        <button
          type="button"
          disabled={isFirst}
          aria-label="First analysis position"
          onClick={() => onNavigate(0)}
        >
          |‹
        </button>
        <button
          type="button"
          disabled={isFirst}
          aria-label="Previous analysis move"
          onClick={() => onNavigate(cursor - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          disabled={isLast}
          aria-label="Next analysis move"
          onClick={() => onNavigate(cursor + 1)}
        >
          ›
        </button>
        <button
          type="button"
          disabled={isLast}
          aria-label="Last analysis position"
          onClick={() => onNavigate(moves.length)}
        >
          ›|
        </button>
        <span>{cursor}/{moves.length}</span>
      </nav>

      <div className="analysis-moves">
        {moves.map((san, index) => {
          const isBlack = index % 2 === 1;
          const ariaLabel = `Analysis move ${Math.floor(index / 2) + 1}${isBlack ? '...' : '.'} ${san}`;
          return (
            <button
              key={index}
              type="button"
              aria-label={ariaLabel}
              aria-current={index + 1 === cursor ? 'step' : undefined}
              onClick={() => onNavigate(index + 1)}
            >
              {san}
            </button>
          );
        })}
      </div>


    </section>
  );
}
