import type { Annotation } from './analysis';
import type { BookMatch } from './openings';
import { MoveBadge } from './MoveBadge';

export function MoveHistory({ moves, annotations, books, viewedPly = moves.length, onNavigate, navigation=true, heading=true }: { moves: readonly string[]; annotations?: ReadonlyMap<number, Annotation>; books?: ReadonlyMap<number, BookMatch>; viewedPly?: number; onNavigate?: (ply: number) => void;navigation?:boolean;heading?:boolean }) {
  const grade = (index: number) => <MoveBadge annotation={annotations?.get(index)} book={books?.get(index)}/>;
  const movePairs = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({ number: Math.floor(i / 2) + 1, white: moves[i], black: moves[i + 1] ?? null });
  }
  const canNavigate = typeof onNavigate === 'function';
  return (
    <section aria-label="Move history">
      {heading&&<div className="section-heading"><h2>Move history</h2><small>SAN notation</small></div>}
      {moves.length === 0 ? <p className="history-empty">No moves yet.</p> :
        <div>
          {navigation&&<div className="history-navigation">
            <button type="button" aria-label="First position" className="history-move" disabled={!canNavigate || viewedPly === 0} onClick={() => onNavigate?.(0)}>{'‹‹'}</button>
            <button type="button" aria-label="Previous move" className="history-move" disabled={!canNavigate || viewedPly === 0} onClick={() => onNavigate?.(viewedPly - 1)}>{'‹'}</button>
            <span>{viewedPly}/{moves.length}</span>
            <button type="button" aria-label="Next move" className="history-move" disabled={!canNavigate || viewedPly === moves.length} onClick={() => onNavigate?.(viewedPly + 1)}>{'›'}</button>
            <button type="button" aria-label="Latest position" className="history-move" disabled={!canNavigate || viewedPly === moves.length} onClick={() => onNavigate?.(moves.length)}>{'››'}</button>
          </div>}
          <div className="history-scroll"><table>
            <caption className="sr-only">Moves played in the current game</caption>
            <thead><tr><th scope="col">Move</th><th scope="col">White</th><th scope="col">Black</th></tr></thead>
            <tbody>{movePairs.map(({ number, white, black }) => {
              const ply = (number - 1) * 2;
              const whitePly = ply + 1;
              const blackPly = ply + 2;
              return (
                <tr key={number}>
                  <th scope="row">{number}</th>
                  <td className={moves.length % 2 === 1 && number === movePairs.length ? 'latest-move' : undefined}>
                    <button type="button" aria-label={`View position after ${number}. ${white}`} aria-current={viewedPly === whitePly ? 'step' : undefined} className={`history-move${viewedPly === whitePly ? ' history-selected' : ''}`} onClick={() => onNavigate?.(whitePly)}>{white}{grade(whitePly - 1)}</button>
                  </td>
                  <td className={moves.length % 2 === 0 && number === movePairs.length ? 'latest-move' : undefined}>
                    {black ? (
                      <>
                        <button type="button" aria-label={`View position after ${number}... ${black}`} aria-current={viewedPly === blackPly ? 'step' : undefined} className={`history-move${viewedPly === blackPly ? ' history-selected' : ''}`} onClick={() => onNavigate?.(blackPly)}>{black}{grade(blackPly - 1)}</button>
                      </>
                    ) : '—'}
                  </td>
                </tr>
              );
            })}</tbody>
          </table></div>
        </div>}
    </section>
  );
}
