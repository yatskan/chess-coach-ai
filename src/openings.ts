import type { Chess } from 'chess.js';

export interface BookData {
  version: number;
  source: string;
  revision: string;
  license: string;
  lines: number;
  names: [string, string][];
  paths?: string[][];
  targets?:Record<string,number>;
  positions: Record<string, Record<string, number>>;
}
export interface BookMatch { eco: string; name: string; source: string; revision: string }

export function validateBook(value: unknown): BookData {
  const data = value as Partial<BookData> | null;
  if (!data || data.version !== 1 || data.source !== 'https://github.com/lichess-org/chess-openings' ||
      typeof data.revision !== 'string' || !/^[a-f0-9]{40}$/.test(data.revision) || data.license !== 'CC0-1.0' ||
      !Array.isArray(data.names) || !data.names.every(item => Array.isArray(item) && /^[A-E]\d\d$/.test(item[0]) && typeof item[1] === 'string') ||
      (data.paths !== undefined && (!Array.isArray(data.paths) || data.paths.length !== data.names.length || !data.paths.every(path => Array.isArray(path) && path.every(move => typeof move === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))))) ||
      (data.targets!==undefined && (!data.targets || Array.isArray(data.targets) || typeof data.targets!=='object' || !Object.values(data.targets).every(index=>Number.isInteger(index) && index>=0 && !!data.names?.[index]))) ||
      !data.positions || typeof data.positions !== 'object') throw new Error('Invalid opening data');
  return data as BookData;
}

export function bookMoves(chess: Chess, data: BookData): Map<number, BookMatch> {
  const result = new Map<number, BookMatch>();
  for (const [index, move] of chess.history({ verbose: true }).entries()) {
    // Ignore counters, preserve side/castling/en-passant rights. A retained opening name is not evidence.
    const key = move.before.split(' ').slice(0, 4).join(' ');
    const nameIndex = data.positions[key]?.[move.lan];
    if (!Number.isInteger(nameIndex) || !data.names[nameIndex]) continue;
    const [eco, name] = data.names[nameIndex];
    result.set(index, { eco, name, source: data.source, revision: data.revision });
  }
  return result;
}

export function bookDescription(book: BookMatch): string {
  return `Book move · Recorded Lichess opening line: ${book.name} (${book.eco})`;
}

export function openingAtPosition(chess:Chess,data:BookData):BookMatch|null {
  const index=data.targets?.[chess.fen().split(' ').slice(0,4).join(' ')];
  if(index===undefined || !data.names[index])return null;
  const [eco,name]=data.names[index];return {eco,name,source:data.source,revision:data.revision};
}
