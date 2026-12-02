export interface PreparedForkText {
  move: string;
  setup: string;
  check: string;
  king: string;
  targetPiece: string;
  targetSquare: string;
  reply: string;
  capture: string;
  capturePiece?: string;
  prevention?: {
    move: string;
    square: string;
    capture: string;
  };
}

export function preparedForkSummary(f: PreparedForkText): string {
  let result = `${f.move} allows ${f.setup}, setting up ${f.check}: a fork of the king on ${f.king} and the ${f.targetPiece} on ${f.targetSquare}. In this example, ${f.reply} is followed by ${f.capture}, taking the ${f.capturePiece ?? f.targetPiece}.`;
  if (f.prevention) {
    result += ` ${f.prevention.move} instead controls ${f.prevention.square}, so the same approach could be met by ${f.prevention.capture}.`;
  }
  return result;
}
