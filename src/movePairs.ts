export interface DisplayedMove {san:string;ply:number}
export interface MovePair<T extends DisplayedMove=DisplayedMove> {number:number;white?:T;black?:T}

export function groupPlies<T extends DisplayedMove>(moves:readonly T[]):MovePair<T>[] {
  const result:MovePair<T>[]=[];
  for(const move of moves) {
    const number=Math.ceil(move.ply/2);
    let pair=result.at(-1);
    if(!pair || pair.number!==number) {pair={number};result.push(pair);}
    if(move.ply%2)pair.white=move;else pair.black=move;
  }
  return result;
}

export function groupVariation(moves:readonly string[],startPly:number):MovePair[] {
  const start=Math.max(0,Math.min(Math.trunc(startPly),moves.length));
  return groupPlies(moves.slice(start).map((san,index)=>({san,ply:start+index+1})));
}

export function formatPairs(pairs:readonly MovePair[]):string {
  return pairs.map(pair=>pair.white ? `${pair.number}.${pair.white.san}${pair.black ? ` ${pair.black.san}`:''}` : `${pair.number}...${pair.black!.san}`).join(' ');
}
