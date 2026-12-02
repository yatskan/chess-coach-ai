import { replay, type GameSession } from './game';

export const ARCHIVE_KEY = 'chess-coach.archive.v1';

export function gamePgn(game: GameSession): string {
  const chess = replay(game.moves);
  const result = chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : chess.isDraw() ? '1/2-1/2' : '*';
  chess.header('Event', 'Chess Coach practice', 'White', game.human === 'w' ? 'You' : 'Practice computer',
    'Black', game.human === 'b' ? 'You' : 'Practice computer', 'Result', result);
  return chess.pgn();
}

export function archiveGame(game: GameSession, storage: Pick<Storage, 'getItem' | 'setItem'>): void {
  if (!game.moves.length) return;
  const existing = storage.getItem(ARCHIVE_KEY);
  const records: unknown = existing ? JSON.parse(existing) : [];
  if (!Array.isArray(records)) throw new Error('Saved archive is invalid');
  // A failed write must leave the current game intact; callers only reset after success.
  storage.setItem(ARCHIVE_KEY, JSON.stringify([...records, {
    savedAt: new Date().toISOString(), game, pgn: gamePgn(game),
  }]));
}

export function downloadPgn(game: GameSession): void {
  const url = URL.createObjectURL(new Blob([gamePgn(game)], { type: 'application/x-chess-pgn;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `chess-coach-${game.id}.pgn`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
