import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export type Promotion = Extract<PieceSymbol, 'q' | 'r' | 'b' | 'n'>;
export interface GameSession {
  id: string;
  revision: number;
  moves: string[];
  human: Color;
  strength: number;
}
export interface OpponentRequest {
  id: string;
  revision: number;
  fen: string;
  moves: string[];
  strength: number;
}
export interface OpponentResult {
  id: string;
  revision: number;
  fen: string;
  move: string | null;
  error?: string;
}

export const STORAGE_KEY = 'chess-coach.practice.v1';

export function createGame(human: Color, strength: number): GameSession {
  return { id: crypto.randomUUID(), revision: 0, moves: [], human, strength };
}

export function replay(moves: readonly string[]): Chess {
  const chess = new Chess();
  for (const move of moves) chess.move(move);
  return chess;
}

export function humanMove(game: GameSession, from: Square, to: Square, promotion?: Promotion): GameSession {
  const chess = replay(game.moves);
  if (chess.isGameOver() || chess.turn() !== game.human) return game;
  try {
    const move = chess.move({ from, to, promotion });
    return { ...game, revision: game.revision + 1, moves: [...game.moves, move.san] };
  } catch {
    return game;
  }
}

export function opponentRequest(game: GameSession): OpponentRequest | null {
  const chess = replay(game.moves);
  if (chess.isGameOver() || chess.turn() === game.human) return null;
  return { id: game.id, revision: game.revision, fen: chess.fen(), moves: game.moves, strength: game.strength };
}

export function matchesPosition(game: GameSession, result: OpponentResult): boolean {
  return game.id === result.id && game.revision === result.revision && replay(game.moves).fen() === result.fen;
}

export function opponentMove(game: GameSession, result: OpponentResult): GameSession {
  if (!matchesPosition(game, result) || !result.move || result.error) return game;
  const chess = replay(game.moves);
  if (chess.isGameOver() || chess.turn() === game.human) return game;
  try {
    const move = chess.move(result.move);
    return { ...game, revision: game.revision + 1, moves: [...game.moves, move.san] };
  } catch {
    return game;
  }
}

export function takeBack(game: GameSession): GameSession {
  if (!game.moves.length) return game;
  const moves = game.moves.slice();
  moves.pop();
  // Return to the human's previous turn, including when an opponent job is pending.
  if (replay(moves).turn() !== game.human && moves.length) moves.pop();
  return { ...game, revision: game.revision + 1, moves };
}

export function restoreGame(serialized: string): GameSession {
  const value: unknown = JSON.parse(serialized);
  if (!value || typeof value !== 'object') throw new Error('Invalid saved game');
  const data = value as Partial<GameSession>;
  if ((data.human !== 'w' && data.human !== 'b') || typeof data.strength !== 'number' ||
      !Number.isInteger(data.strength) || data.strength < 500 || data.strength > 2500 ||
      !Array.isArray(data.moves) || data.moves.length > 2000 || data.moves.some(move => typeof move !== 'string')) {
    throw new Error('Invalid saved game');
  }
  const chess = new Chess();
  for (const san of data.moves) {
    if (chess.isGameOver()) throw new Error('Moves after game end');
    chess.move(san);
  }
  // New identity prevents a job from a previous lifecycle being accepted.
  return { ...createGame(data.human, data.strength), moves: chess.history() };
}

export function positionStatus(chess: Chess, human: Color): string {
  if (chess.isCheckmate()) return chess.turn() === human ? 'Checkmate. The computer wins.' : 'Checkmate. You win!';
  if (chess.isStalemate()) return 'Draw by stalemate.';
  if (chess.isThreefoldRepetition()) return 'Draw by threefold repetition.';
  if (chess.isInsufficientMaterial()) return 'Draw by insufficient material.';
  if (chess.isDrawByFiftyMoves()) return 'Draw by the fifty-move rule.';
  const turn = chess.turn() === human ? 'Your turn' : 'Computer to move';
  return chess.isCheck() ? `${turn} · check` : turn;
}
