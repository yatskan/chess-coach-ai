// Mechanical reflection for synthetic fixtures; callers validate legality with chess.js.
export function mirrorFen(fen:string):string {
  const fields=fen.split(' '),[placement,turn,castling,ep,halfmove,fullmove]=fields;
  if(fields.length!==6)throw new Error('Invalid FEN fields');
  const ranks=placement.split('/');
  if(ranks.length!==8 || ranks.some(rank=>!/^[-prnbqkPRNBQK1-8]+$/.test(rank) || [...rank].reduce((n,c)=>n+(/[1-8]/.test(c)?Number(c):1),0)!==8 || rank.includes('-')))throw new Error('Invalid FEN ranks');
  if(!/^[wb]$/.test(turn) || !(castling==='-' || /^[KQkq]+$/.test(castling) && new Set(castling).size===castling.length) || !/^(?:-|[a-h][36])$/.test(ep) || !/^\d+$/.test(halfmove) || !/^[1-9]\d*$/.test(fullmove))throw new Error('Invalid FEN metadata');
  const swap=(c:string)=>c===c.toLowerCase()?c.toUpperCase():c.toLowerCase();
  const reflected=ranks.reverse().map(rank=>rank.replace(/[a-z]/gi,swap)).join('/');
  const rights=[...'KQkq'].filter(c=>castling.includes(swap(c))).join('') || '-';
  return `${reflected} ${turn==='w'?'b':'w'} ${rights} ${ep==='-'?'-':`${ep[0]}${9-Number(ep[1])}`} ${halfmove} ${fullmove}`;
}
export function mirrorUci(uci:string):string {
  if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) || uci.slice(0,2)===uci.slice(2,4))throw new Error('Invalid UCI');
  return `${uci[0]}${9-Number(uci[1])}${uci[2]}${9-Number(uci[3])}${uci.slice(4)}`;
}
