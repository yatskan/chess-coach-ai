import {Chess,type Color,type Move,type PieceSymbol,type Square} from 'chess.js';

export interface QueenPin {square:Square;piece:PieceSymbol;queen:Square;attacker:Square;attackerPiece:PieceSymbol}
export interface ExchangeMove {san:string;lan:string;label:string;from:Square;to:Square;beforeFen:string;afterFen:string}
export interface ExchangeLesson {
  pin:QueenPin;exchange:ExchangeMove;unsafe:ExchangeMove;punishment:ExchangeMove;
  queenRecapture:ExchangeMove;tempo:ExchangeMove;alternative:ExchangeMove;development?:ExchangeMove;
  illustration:string[];
}
const fact=(move:Move):ExchangeMove=>({san:move.san,lan:move.lan,label:`${move.before.split(' ')[5]}${move.color==='w' ? '.':'...'}${move.san}`,from:move.from,to:move.to,beforeFen:move.before,afterFen:move.after});

// Relative pins are legal to break. Establish the actual queen capture separately;
// never describe this as the king-safety restriction of an absolute pin.
export function queenPins(board:Chess,color:Color):QueenPin[] {
  const queen=board.board().flat().find(piece=>piece?.color===color && piece.type==='q');
  if(!queen)return [];
  const result:QueenPin[]=[],qx=queen.square.charCodeAt(0)-97,qy=Number(queen.square[1])-1;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
    let blocker:{square:Square;piece:PieceSymbol}|undefined;
    for(let x=qx+dx,y=qy+dy;x>=0 && x<8 && y>=0 && y<8;x+=dx,y+=dy) {
      const square=`${String.fromCharCode(97+x)}${y+1}` as Square,piece=board.get(square);
      if(!piece)continue;
      if(!blocker) {if(piece.color!==color || piece.type==='k')break;blocker={square,piece:piece.type};continue;}
      if(piece.color!==color && (piece.type==='q' || piece.type===(dx===0 || dy===0 ? 'r':'b')))
        result.push({...blocker,queen:queen.square,attacker:square,attackerPiece:piece.type});
      break;
    }
  }
  return result;
}
function replayLine(fen:string,pv:readonly string[]):Move[] {
  const board=new Chess(fen);return pv.map(uci=>board.move(uci));
}
function attacksQueen(move:Move,queen:Square):boolean {
  const fields=move.after.split(' ');fields[1]=move.color;fields[3]='-';
  return new Chess(fields.join(' ')).moves({square:move.to,verbose:true}).some(item=>item.to===queen && item.captured==='q');
}
const developing=(move:Move)=>!move.captured && (move.piece==='n' || move.piece==='b') && move.from[1]===(move.color==='w' ? '1':'8');

// A general exchange/relative-pin motif, derived from legal positions in both
// compared lines. No opening name, SAN sequence or score threshold is matched.
export function inspectExchange(fen:string,playedPv:readonly string[],bestPv:readonly string[]):ExchangeLesson|undefined {
  try {
    const played=replayLine(fen,playedPv),best=replayLine(fen,bestPv),move=played[0],exchange=played[1],alternative=best[0];
    if(!move || !exchange || !alternative || exchange.color===move.color || exchange.piece!=='p' || exchange.captured!=='p' ||
      !/^[de][45]$/.test(exchange.to) || alternative.color!==move.color || alternative.piece!=='p' || alternative.captured!=='p' ||
      alternative.from!==exchange.to || alternative.to!==exchange.from)return;
    const afterExchange=new Chess(exchange.after);
    const recaptureIndex=played.findIndex((item,index)=>index>=2 && index<=6 && item.color===move.color && item.piece==='q' && item.captured==='p' && item.to===exchange.to);
    const recapture=played[recaptureIndex],tempo=played[recaptureIndex+1];
    if(recaptureIndex<0 || !tempo || !developing(tempo) || !attacksQueen(tempo,recapture.to))return;
    for(const pin of queenPins(afterExchange,move.color)) {
      const unsafe=afterExchange.moves({square:pin.square,verbose:true}).find(item=>item.to===exchange.to && item.captured==='p');
      if(!unsafe)continue;
      const exposed=new Chess(unsafe.after);
      const punishment=exposed.moves({square:pin.attacker,verbose:true}).find(item=>item.to===pin.queen && item.captured==='q');
      if(!punishment)continue;
      const development=best.slice(1,7).find((item,index)=>{
        const reply=best[index+2];
        return item.color===move.color && developing(item) && reply?.piece==='q' && attacksQueen(item,reply.from);
      });
      return {pin,exchange:fact(exchange),unsafe:fact(unsafe),punishment:fact(punishment),queenRecapture:fact(recapture),tempo:fact(tempo),alternative:fact(alternative),development:development && fact(development),
        illustration:[move.lan,exchange.lan,unsafe.lan,punishment.lan]};
    }
  } catch { /* An incomplete/illegal comparison establishes no teaching motif. */ }
}
