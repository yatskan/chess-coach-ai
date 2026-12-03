import { replay } from './game';
import { analysisKey, parseInfo, terminalObservation,needsBlunderConfirmation, type AnalysisLine, type MoveAssessment, type Observation } from './analysis';

export type EngineRole = { role: 'analysis' } | { role: 'opponent'; strength: number; network?: 'full' | 'lite' };
export function opponentProfile(strength: number, bounds = { min: 1320, max: 3190 }) {
  if (!Number.isInteger(strength) || strength < 500 || strength > 2500) throw new Error('Invalid opponent setting');
  if (strength >= bounds.min && strength <= bounds.max) return { limited: true, elo: strength, nodes: null, movetime: 1500 };
  if (strength > bounds.max) throw new Error('Engine cannot support the requested setting');
  // Explicit effort-limited practice BELOW the native rating range, never certified Elo.
  return { limited: false, elo: null, nodes: Math.round(64 * 400 ** ((strength - 500) / (bounds.min - 500))), movetime: null };
}

export class StockfishAnalysis {
  private worker: Worker;
  private listener: ((line: string) => void) | null = null;
  private rejectPending: ((reason: Error) => void) | null = null;
  private ready: Promise<void>;
  private closed = false;
  private bounds: { min: number; max: number } | null = null;
  constructor(private config: EngineRole = { role: 'analysis' }) {
    const engine = config.role === 'opponent' && config.network === 'lite'
      ? 'stockfish-19-lite-single.js' : 'stockfish-19-single.js';
    this.worker = new Worker(`${import.meta.env?.BASE_URL ?? '/'}engine/${engine}?role=${config.role}`);
    this.worker.onmessage = event => {
      if (typeof event.data === 'string') for (const line of event.data.split('\n')) this.listener?.(line.trim());
    };
    this.worker.onerror = () => this.fail(new Error('Stockfish could not load'));
    this.worker.onmessageerror = () => this.fail(new Error('Stockfish message failed'));
    this.ready = this.initialize();
    // A cached assessment can finish without awaiting initialization. Disposal must
    // still observe its rejection; consumers awaiting ready keep receiving errors.
    void this.ready.catch(() => {});
  }
  private send(command: string) { this.worker.postMessage(command); }
  private fail(error: Error) { this.closed = true; this.rejectPending?.(error); this.worker.terminate(); }
  private waitFor<T>(handle: (line: string, done: (value: T) => void) => void, start: () => void): Promise<T> {
    return new Promise((resolve, reject) => {
      if (this.closed) { reject(new Error('Analysis cancelled')); return; }
      const timer = setTimeout(() => this.fail(new Error('Stockfish timed out')), 45_000);
      const cleanup = () => { clearTimeout(timer); this.listener = null; this.rejectPending = null; };
      this.rejectPending = error => { cleanup(); reject(error); };
      this.listener = line => {
        try { handle(line, value => { cleanup(); resolve(value); }); }
        catch (error) { cleanup(); reject(error); }
      };
      try { start(); } catch (error) { cleanup(); reject(error); }
    });
  }
  private async initialize() {
    await this.waitFor<void>((line, done) => {
      const bounds = /^option name UCI_Elo .* min (\d+) max (\d+)/.exec(line);
      if (bounds) this.bounds = { min: Number(bounds[1]), max: Number(bounds[2]) };
      if (line === 'uciok') done();
    }, () => this.send('uci'));
    await this.waitFor<void>((line, done) => { if (line === 'readyok') done(); }, () => {
      this.send('setoption name Hash value 32');
      this.send('setoption name UCI_ShowWDL value true');
      if (this.config.role === 'analysis') {
        this.send('setoption name Skill Level value 20');
        this.send('setoption name UCI_LimitStrength value false');
        this.send('setoption name MultiPV value 2');
      } else {
        if (!this.bounds) throw new Error('Engine rating bounds unavailable');
        const profile = opponentProfile(this.config.strength, this.bounds);
        this.send('setoption name MultiPV value 1');
        this.send(`setoption name UCI_LimitStrength value ${profile.limited}`);
        if (profile.elo !== null) this.send(`setoption name UCI_Elo value ${profile.elo}`);
        else this.send('setoption name Skill Level value 0');
      }
      this.send('ucinewgame'); this.send('isready');
    });
  }
  private position(moves: readonly string[]) {
    const uci = replay(moves).history({ verbose: true }).map(move => move.lan).join(' ');
    this.send(`position startpos${uci ? ` moves ${uci}` : ''}`);
  }
  async choose(moves: readonly string[]): Promise<string | null> {
    if (this.config.role !== 'opponent') throw new Error('Analyst cannot play as opponent');
    await this.ready;
    const chess = replay(moves);
    if (chess.isGameOver()) return null;
    if (!this.bounds) throw new Error('Missing engine bounds');
    const profile = opponentProfile(this.config.strength, this.bounds);
    return this.waitFor<string>((line, done) => {
      const move = /^bestmove ([a-h][1-8][a-h][1-8][qrbn]?)(?:\s|$)/.exec(line)?.[1];
      if (move) done(chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }).san);
    }, () => {
      this.position(moves);
      this.send(profile.nodes !== null ? `go nodes ${profile.nodes}` : `go movetime ${profile.movetime}`);
    });
  }
  async analyze(moves: readonly string[], restrictedMove?: string, depth = 16, movetime=4000): Promise<Observation> {
    if (this.config.role !== 'analysis') throw new Error('Opponent cannot supply analysis');
    await this.ready;
    if (this.closed) throw new Error('Analysis cancelled');
    const chess = replay(moves);
    const terminal = terminalObservation(chess, moves);
    if (terminal) return terminal;
    if (restrictedMove && !chess.moves({ verbose: true }).some(move => move.lan === restrictedMove)) throw new Error('Illegal restricted move');
    await this.waitFor<void>((line, done) => { if (line === 'readyok') done(); }, () => {
      this.send(`setoption name MultiPV value ${restrictedMove ? 1 : 2}`);
      this.send('setoption name Clear Hash'); this.send('isready');
    });
    const linesByDepth = new Map<number, Map<number, AnalysisLine>>();
    return this.waitFor<Observation>((line, done) => {
      const info = parseInfo(line, chess.turn());
      if (info?.line.wdl) {
        const lines = linesByDepth.get(info.line.depth) ?? new Map();
        lines.set(info.rank, info.line); linesByDepth.set(info.line.depth, lines);
      }
      if (!line.startsWith('bestmove ')) return;
      const count = restrictedMove ? 1 : Math.min(2, chess.moves().length);
      const completedDepth = [...linesByDepth.keys()].sort((a, b) => b - a).find(value => linesByDepth.get(value)!.size === count);
      if (completedDepth === undefined) throw new Error('No completed analysis');
      const lines = [...linesByDepth.get(completedDepth)!.entries()].sort(([a], [b]) => a - b).map(([, value]) => value);
      for (const result of lines) {
        const branch = replay(moves);
        for (const uci of result.pv) {
          if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error('Invalid analysis move');
          branch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        }
      }
      if (restrictedMove && lines[0].move !== restrictedMove) throw new Error('Engine ignored restricted move');
      done({ key: analysisKey(moves), fen: chess.fen(), depth: completedDepth, lines, terminal: false });
    }, () => {
      this.position(moves);
      this.send(`go depth ${depth} movetime ${movetime}${restrictedMove ? ` searchmoves ${restrictedMove}` : ''}`);
    });
  }
  async assess(moves: readonly string[], san: string, best?: Observation): Promise<MoveAssessment> {
    const chess = replay(moves);
    const beforeFen = chess.fen();
    const playedMove = chess.move(san);
    let root = best?.key === analysisKey(moves) && best.fen === beforeFen && best.depth >= 16 ? best : await this.analyze(moves);
    let played: AnalysisLine;
    const completed = root.lines.find(line => line.move === playedMove.lan && line.depth === root.depth);
    if (completed) played = completed;
    else {
      const terminal = terminalObservation(chess, [...moves, san]);
      played = terminal ? { ...terminal.lines[0], depth: root.depth, move: playedMove.lan } :
        (await this.analyze(moves, playedMove.lan, root.depth,root.depth>=20 ? 12000:4000)).lines[0];
    }
    const result=():MoveAssessment=>({ key: analysisKey([...moves, san]), beforeFen, afterFen: chess.fen(), mover: playedMove.color, move: playedMove.lan, best: root, played });
    if(needsBlunderConfirmation(result())) {
      root=await this.analyze(moves,undefined,20,12000);
      if(root.depth<20)throw new Error('Blunder confirmation did not reach depth 20');
      played=root.lines.find(line=>line.move===playedMove.lan && line.depth===root.depth) ?? (await this.analyze(moves,playedMove.lan,root.depth,12000)).lines[0];
      if(played.depth!==root.depth)throw new Error('Blunder confirmation needs matching depths');
    }
    return result();
  }
  dispose() { this.fail(new Error('Analysis cancelled')); }
}
