// Presentational local-builder draft, fully reviewed before integration.
import { OpeningMark } from './OpeningMark';

interface Route {
  id: string;
  name: string;
}

interface Props {
  name: string;
  routes: readonly Route[];
  ready?: boolean;
  error?: string;
  onOpen: (id?: string, ply?: number) => void;
}

export function OpeningStudyLinks({
  name,
  routes,
  ready = true,
  error,
  onOpen
}: Props) {
  return (
    <nav aria-label="Opening study links" className="opening-study-links">
      <button
        type="button"
        className="study-action opening-study-main"
        disabled={!ready}
        onClick={() => onOpen(undefined, 0)}
      >
        <OpeningMark />
        <span>Learn more about the {name}</span>
      </button>

      <ul className="opening-route-links">
        {routes
          .filter(route => route.id !== 'game')
          .map(route => (
            <li key={route.id}>
              <button
                type="button"
                className="study-action opening-route-link"
                disabled={!ready}
                onClick={() => onOpen(route.id, 0)}
              >
                {route.name}
              </button>
            </li>
          ))}
      </ul>

      {!ready && error && <small role="status">{error}</small>}
      {!ready && !error && (
        <small role="status">Preparing the opening lesson…</small>
      )}
    </nav>
  );
}
