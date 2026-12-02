import {Chess,type Color,type PieceSymbol,type Square} from 'chess.js';
import {replay} from './game';
import {analysisKey,type Observation} from './analysis';
import {materialPlanText} from './materialPlanText';
import {queenPins} from './exchangeLesson';

const names:Record<PieceSymbol,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const values:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
const other=(color:Color):Color=>color==='w'?'b':'w';
const side=(color:Color)=>color==='w'?'White':'Black';

export function captureQueenTrade(board:Chess,uci:string) {
  const position=new Chess(board.fen());
  const move=position.moves({verbose:true}).find(candidate=>candidate.lan===uci && candidate.captured);
  if(!move)return;
  const pin=queenPins(board,move.color).find(item=>item.square===move.from && item.attackerPiece==='q');
  if(!pin)return;
  position.move(move.lan);
  const reply=position.moves({square:pin.attacker,verbose:true}).find(candidate=>candidate.to===pin.queen && candidate.captured==='q');
  if(!reply)return;
  position.move(reply.lan);
  const recapture=position.moves({verbose:true}).find(candidate=>candidate.to===reply.to && candidate.captured==='q');
  if(recapture)return {move,reply,recapture};
}

export function checkedKingAttack(moves:readonly string[],observation?:Observation):string|undefined {
  const board=replay(moves),line=observation?.lines[0];
  if(!observation || observation.key!==analysisKey(moves) || observation.fen!==board.fen() || observation.depth<16 ||
    !line?.move || line.depth!==observation.depth || line.pv[0]!==line.move)return;
  try {
    const [check,reply,followUp]=line.pv.map(uci=>board.move(uci));
    if(!/[+#]$/.test(check.san))return;
    if(check.piece==='p' && reply?.captured==='p' && reply.to===check.to && followUp?.piece==='q' && /[+#]$/.test(followUp.san)) {
      return `In the strongest line found, a pawn check draws a ${names[reply.piece]} away and lets the queen join the attack with check.`;
    }
    return 'The strongest line found starts with a check.';
  }catch {return undefined;}
}

export function exposedKingPlans(moves:readonly string[],observation?:Observation):string[]|undefined {
  const board=replay(moves),color=board.turn(),opponent=other(color);
  if(board.isGameOver() || board.isCheck())return;
  const king=board.board().flat().find(piece=>piece?.color===opponent && piece.type==='k');
  const legal=board.moves({verbose:true});
  if(!king || Math.abs(Number(king.square[1])-(opponent==='w'?1:8))<2 || !legal.some(move=>/[+#]$/.test(move.san)))return;
  const checkIdea=checkedKingAttack(moves,observation);
  const plans=[`${side(opponent)}’s king is exposed on ${king.square}. ${checkIdea ?? 'Start by comparing the legal checks and how the king could respond.'}`];
  const last=board.history({verbose:true}).at(-1);
  const trade=last && legal.filter(move=>move.to===last.to && move.captured && move.captured!=='p').map(move=>captureQueenTrade(board,move.lan)).find(Boolean);
  if(trade)plans.push(`Taking the ${names[trade.move.captured!]} on ${trade.move.to} is legal. It lets ${side(opponent)} trade queens, so compare that simpler option with keeping the attack going.`);
  return plans;
}
export interface RevealedAttack {square:Square;piece:PieceSymbol;target:Square;targetPiece:PieceSymbol;blockerSquare:Square;blockerPiece:PieceSymbol}
export function revealedAttack(before:Chess,uci:string):RevealedAttack|undefined {
  try {
    const after=new Chess(before.fen()),move=after.move(uci);
    if(move.captured || after.isCheck())return;
    const fields=after.fen().split(' ');fields[1]=move.color;fields[3]='-';
    const threats=new Chess(fields.join(' '));
    for(const piece of after.board().flat()) {
      if(!piece || piece.color!==move.color || !['b','r','q'].includes(piece.type) || before.get(piece.square)?.type!==piece.type || before.get(piece.square)?.color!==piece.color)continue;
      const capture=threats.moves({square:piece.square,verbose:true}).filter(candidate=>candidate.captured && candidate.captured!=='p' &&
        !before.attackers(candidate.to,move.color).includes(piece.square)).sort((a,b)=>values[b.captured!]-values[a.captured!])[0];
      if(capture) {
        const dx=Math.sign(capture.to.charCodeAt(0)-piece.square.charCodeAt(0)),dy=Math.sign(Number(capture.to[1])-Number(piece.square[1]));
        let x=piece.square.charCodeAt(0)+dx,y=Number(piece.square[1])+dy,blocked=false;
        while(x!==capture.to.charCodeAt(0) || y!==Number(capture.to[1])) {
          if(`${String.fromCharCode(x)}${y}`===move.from)blocked=true;
          x+=dx;y+=dy;
        }
        if(!blocked)continue;
      }
      if(capture)return {square:piece.square,piece:piece.type,target:capture.to,targetPiece:capture.captured!,blockerSquare:move.from,blockerPiece:move.piece};
    }
  } catch {/* Only legal moves and usable attacks become planning facts. */}
}
export function coordinatedPlan(moves:readonly string[],observation?:Observation):RevealedAttack|undefined {
  const board=replay(moves),best=observation?.lines[0];
  if(!observation || observation.key!==analysisKey(moves) || observation.fen!==board.fen() || observation.depth<16 || best?.depth!==observation.depth || best.score.kind!=='cp')return;
  const sign=board.turn()==='w'?1:-1;
  for(const line of observation.lines.slice(0,2)) {
    if(line.depth!==observation.depth || !line.move || line.pv[0]!==line.move || line.score.kind!=='cp' || (best.score.value-line.score.value)*sign>100)continue;
    try {
      const path=replay(moves);for(const uci of line.pv)path.move(uci);
      const fact=revealedAttack(board,line.move);if(fact)return fact;
    } catch {/* An illegal or stale engine line supplies no plan. */}
  }
}
export function materialPositionText(moves:readonly string[]|Chess,human?:Color):string {
  const board=moves instanceof Chess?moves:replay(moves),color=human??board.turn(),opponent=other(color);
  const count=(owner:Color,type:PieceSymbol)=>board.board().flat().filter(piece=>piece?.color===owner && piece.type===type).length;
  const difference=(['q','r','b','n','p'] as const).map(type=>({type,number:count(color,type)-count(opponent,type)}));
  if(difference.reduce((sum,item)=>sum+item.number*values[item.type],0)<=0)return '';
  const label=(type:PieceSymbol,number:number)=>number===1?`a ${names[type]}`:`${number===2?'two':number} ${names[type]}s`;
  return materialPlanText(human?'You':side(color),difference.filter(item=>item.number>0).map(item=>label(item.type,item.number)),difference.filter(item=>item.number<0).map(item=>label(item.type,-item.number)));
}
export function kingPawnBlockade(moves:readonly string[]|Chess,human?:Color):string {
  const board=moves instanceof Chess?moves:replay(moves),color=human??board.turn(),king=board.board().flat().find(piece=>piece?.color===color && piece.type==='k');if(!king)return '';
  for(const pawn of board.board().flat()) {
    if(pawn?.color!==color || pawn.type!=='p' || Math.abs(pawn.square.charCodeAt(0)-king.square.charCodeAt(0))>1 || Math.abs(Number(pawn.square[1])-Number(king.square[1]))>2)continue;
    const square=`${pawn.square[0]}${Number(pawn.square[1])+(color==='w'?1:-1)}` as Square,target=board.get(square);
    if(target?.color===other(color) && target.type==='p')return `${human?'Your':`${side(color)}’s`} pawn on ${pawn.square} holds up ${side(other(color))}’s pawn on ${square}. Keep that pawn cover in mind before opening this wing.`;
  }
  return '';
}

function nextPawnSquare(from:Square,color:Color):Square|undefined {
  const rank=Number(from[1])+(color==='w' ? 1:-1);
  if(rank>=1 && rank<=8)return `${from[0]}${rank}` as Square;
}

export function kingPawnAdvance(board:Chess):string|undefined {
  const color=board.turn(),history=board.history({verbose:true}),last=history.at(-1);
  if(!last || last.color===color || last.piece!=='p' || last.captured || board.isCheck() || board.isGameOver())return;
  const king=board.board().flat().find(piece=>piece?.color===color && piece.type==='k');
  const advance=nextPawnSquare(last.to,last.color);
  if(!king || !advance || Math.abs(advance.charCodeAt(0)-king.square.charCodeAt(0))>1 ||
     Math.abs(Number(advance[1])-Number(king.square[1]))>3)return;
  // Test the opponent's follow-up against the current pawn cover, before any defense.
  const fen=board.fen().split(' ');
  fen[1]=last.color;fen[3]='-';
  const scenario=new Chess(fen.join(' '));
  const push=scenario.moves({square:last.to,verbose:true}).find(move=>move.to===advance && !move.captured && !move.promotion);
  if(!push)return;
  scenario.move(push.lan);
  const target=scenario.board().flat().find(piece=>piece?.color===color && piece.type==='p' &&
    Math.abs(piece.square.charCodeAt(0)-king.square.charCodeAt(0))<=1 &&
    Math.abs(Number(piece.square[1])-Number(king.square[1]))<=2 &&
    scenario.attackers(piece.square,last.color).includes(advance));
  if(!target)return;
  const castled=history.some(move=>move.color===color && (move.isKingsideCastle() || move.isQueensideCastle()));
  return `Watch for …${push.san}. It would attack the pawn on ${target.square} in front of ${side(color)}’s ${castled?'castled ':''}king on ${king.square}.`;
}

export function centralAdvancePreparation(board:Chess,pawn:Square) {
  const color=board.turn();
  const advance=board.moves({square:pawn,verbose:true}).find(move=>move.piece==='p' && move.isBigPawn());
  if(!advance || !/^[de][45]$/.test(advance.to))return;
  const after=new Chess(advance.after);
  const queen=after.board().flat().find(piece=>piece?.color===color && piece.type==='q');
  if(!queen)return;
  for(const reply of after.moves({verbose:true})) {
    if(reply.to!==advance.to || reply.piece!=='n' || reply.captured!=='p')continue;
    const captured=new Chess(reply.after);
    if(!captured.attackers(queen.square,reply.color).includes(reply.to) ||
       captured.moves({verbose:true}).some(move=>move.to===reply.to && move.captured==='n'))continue;
    const support=board.moves({verbose:true}).find(move=>move.piece==='p' && !move.captured &&
      new Chess(move.after).attackers(advance.to,color).includes(move.to));
    if(support)return {square:advance.to,knight:reply.from,queen:queen.square};
  }
}
