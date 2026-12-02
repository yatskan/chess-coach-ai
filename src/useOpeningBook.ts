import { useEffect, useMemo, useState } from 'react';
import { replay } from './game';
import { bookMoves, validateBook, type BookData, type BookMatch } from './openings';

let pending: Promise<BookData> | null = null;
function loadBook() {
  pending ??= fetch(`${import.meta.env.BASE_URL}opening-book.json`, { credentials: 'omit' })
    .then(response => { if (!response.ok) throw new Error('Opening data unavailable'); return response.json(); })
    .then(validateBook).catch(error => { pending = null; throw error; });
  return pending;
}

export function useBookData(enabled: boolean) {
  const [data, setData] = useState<BookData | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void loadBook().then(value => { if (active) setData(value); }).catch(() => { /* Missing data means unknown, never an invented book tag. */ });
    return () => { active = false; };
  }, [enabled]);
  return enabled ? data : null;
}

export function useOpeningBook(moves: readonly string[], enabled: boolean) {
  const data = useBookData(enabled);
  return useMemo(() => enabled && data ? bookMoves(replay(moves), data) : new Map<number, BookMatch>(), [data, moves, enabled]);
}
