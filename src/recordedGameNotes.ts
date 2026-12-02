import {Chess,type Color,type Move,type Square} from 'chess.js';
import {analysisKey,formatScore,type Observation} from './analysis';
import {formatPairs,groupVariation} from './movePairs';
import {replay} from './game';
import {openingLesson} from './openingLessons';
import {variationPlan} from './openingCurriculum';
import {openingRouteSpecs} from './openingRouteSpecs';
import {revealedAttack} from './positionPlan';
import {candidateIdea} from './positionCoach';
import {colorName,other,pieceNames} from './tacticalEvidence';
import type {StudyVariation} from './variations';
import {englishPlans,isEnglishAttack} from './najdorfEnglish';
import {isAcceleratedMaroczy,maroczyPlans,maroczyRecordedNotes} from './maroczyBind';
import {alienPlans,isAlienGambit} from './alienGambit';

// This is the Open Variation anchor in the Lichess opening catalog.
const openPanov=['e4','c6','c4','e5'];
const acceptedMorra=['e4','c5','d4','cxd4','c3','dxc3'];
const charousek=['d4','d5','c4','e6','Nc3','Be7'];
const positionKey=(board:Chess)=>board.fen().split(' ').slice(0,4).join(' ');
const queenGambitDeclined=positionKey(replay(['d4','d5','c4','e6']));
const threeKnights=positionKey(replay(['d4','d5','c4','e6','Nc3','Nf6','Nf3']));
const lasker=positionKey(replay(['d4','d5','c4','e6','Nc3','Be7','Nf3','Nf6','Bg5','h6','Bh4','O-O','e3','Ne4']));

function centralBreak(board:Chess,move:Move):string|undefined {
  if(move.piece!=='p' || move.captured || !/^[de][45]$/.test(move.to))return;
  const targets=board.board().flat().filter(piece=>piece?.type==='p' && piece.color!==move.color &&
    /^[c-f][45]$/.test(piece.square) && board.attackers(piece.square,move.color).includes(move.to));
  if(!targets.length)return;
  const exchange=board.moves({verbose:true}).find(reply=>reply.piece==='p' && reply.captured==='p' && reply.to===move.to);
  const recapture=exchange && new Chess(exchange.after).moves({verbose:true}).find(reply=>reply.piece==='p' && reply.to===move.to && reply.captured==='p');
  const consequence=recapture ? ` If ${exchange.san}, ${recapture.san} keeps a pawn on ${move.to}.`:'';
  return `${move.san} challenges the pawn${targets.length>1?'s':''} on ${targets.map(piece=>piece!.square).join(' and ')}.${consequence}`;
}

function supportedBreak(board:Chess,move:Move):string|undefined {
  if(move.piece!=='p' || move.captured || board.isCheck() || move.to[1] !== (move.color==='w'?'4':'5'))return;
  const fields=board.fen().split(' ');
  fields[1]=move.color;
  fields[3]='-';
  const nextTurn=new Chess(fields.join(' '));
  for(const push of nextTurn.moves({verbose:true})){
    if(push.piece!=='p' || push.captured || !/^[c-f]/.test(push.to) || push.from[1]!==move.to[1] ||
       !board.attackers(push.to,move.color).includes(move.to))continue;
    const following=new Chess(push.after);
    const exchange=following.moves({verbose:true}).find(reply=>reply.piece==='p' && reply.to===push.to && reply.captured==='p');
    if(!exchange)continue;
    const recapture=new Chess(exchange.after).moves({square:move.to,verbose:true}).find(reply=>reply.to===push.to && reply.captured==='p');
    if(!recapture)continue;
    return `${move.san} backs the ${push.san} break. If ${colorName(other(move.color))} meets it with ${exchange.san}, ${recapture.san} keeps a pawn on ${push.to}.`;
  }
}

function kingCoverTactic(board:Chess,move:Move):string|undefined {
  if(move.captured!=='p' || move.piece==='p' || move.piece==='q')return;
  const king=board.board().flat().find(piece=>piece?.color!==move.color && piece?.type==='k');
  if(!king || Math.abs(king.square.charCodeAt(0)-move.to.charCodeAt(0))>2 || Math.abs(Number(king.square[1])-Number(move.to[1]))>2)return;
  for(const takes of board.moves({verbose:true}).filter(reply=>reply.piece==='p' && reply.to===move.to && reply.captured===move.piece)){
    const openCover=new Chess(takes.after);
    for(const sacrifice of openCover.moves({verbose:true}).filter(reply=>reply.piece==='r' && reply.captured && reply.captured!=='p')){
      const recapture=new Chess(sacrifice.after).moves({verbose:true}).find(reply=>reply.piece==='p' && reply.to===sacrifice.to && reply.captured==='r');
      if(!recapture)continue;
      const exposed=new Chess(recapture.after);
      const check=exposed.moves({verbose:true}).find(reply=>reply.piece==='q' && reply.to[0]===takes.from[0] &&
        /[+#]$/.test(reply.san) && openCover.attackers(reply.to,other(move.color)).includes(recapture.from) &&
        new Chess(reply.after).attackers(king.square,move.color).includes(reply.to) &&
        !new Chess(reply.after).moves({verbose:true}).some(answer=>answer.to===reply.to && answer.captured==='q'));
      if(!check)continue;
      return `Taking the ${pieceNames[move.piece]} with ${takes.san} opens the ${takes.from[0]}-file in front of the king. If ${sacrifice.san} draws the pawn away with ${recapture.san}, ${check.san} exploits the open file. The pawn from ${recapture.from} can no longer take the queen on ${check.to}.`;
    }
  }
}

export function recordedPositionNote(path:readonly string[]):string|undefined {
  if(!path.length)return;
  const board=replay(path),move=board.history({verbose:true}).at(-1)!;
  const structure=centralBreak(board,move) ?? supportedBreak(board,move) ?? kingCoverTactic(board,move);
  if(structure)return structure;

  const before=new Chess(move.before);
  const revealed=revealedAttack(before,move.lan);
  if(revealed)return `${move.san} clears ${revealed.blockerSquare}, so the ${pieceNames[revealed.piece]} on ${revealed.square} now attacks the ${pieceNames[revealed.targetPiece]} on ${revealed.target}.`;
  const backward=move.color==='w' ? move.to[1]<move.from[1]:move.to[1]>move.from[1];
  if(move.piece==='b' && !move.captured && backward){
    const square=(['d5','e5','d4','e4'] as const).find(target=>
      before.attackers(target,move.color).includes(move.from) && board.attackers(target,move.color).includes(move.to));
    if(square)return `${move.san} pulls ${colorName(move.color)}’s bishop back while keeping control of ${square}.`;
  }
}

function hasPawn(board:Chess,squares:readonly Square[],color:Color):boolean {
  return squares.some(square=>board.get(square)?.type==='p' && board.get(square)?.color===color);
}

function carlsbadPlans(board:Chess):string[]|undefined {
  if(!hasPawn(board,['d4'],'w') || !hasPawn(board,['e2','e3'],'w') ||
     !hasPawn(board,['d5'],'b') || !hasPawn(board,['c6','c7'],'b'))return;
  const pawns=board.board().flat().filter(piece=>piece?.type==='p');
  if(pawns.some(pawn=>pawn!.color==='w' ? pawn!.square[0]==='c':pawn!.square[0]==='e'))return;
  let white='White can build toward e4 to challenge d5.';
  if(hasPawn(board,['f3'],'w'))white='White’s pawn on f3 supports e4. If Black exchanges on e4, White can consider recapturing with the f-pawn to rebuild the center.';
  else if(hasPawn(board,['f2'],'w') && !board.get('e2') && board.get('g1')?.type==='n' && board.get('g1')?.color==='w'){
    white='White can prepare e4 by developing the g1 knight to e2 and playing f3. That route leaves the f-pawn free to support the break.';
  }else if(hasPawn(board,['f2'],'w') && board.get('e2')?.type==='n' && board.get('e2')?.color==='w'){
    white='White’s e2-knight leaves the f-pawn free. Playing f3 would give e4 pawn support.';
  }
  const black=hasPawn(board,['c6'],'b')
    ? 'Black’s c6-pawn holds d5 in place. A well-timed ...c5 would challenge d4 and change that structure.'
    : 'Black can use ...c6 to reinforce d5 or look for ...c5 to challenge d4 directly.';
  return [white,black];
}

function centralTension(board:Chess):string[] {
  const pawns=board.board().flat().filter(piece=>piece?.type==='p' && /^[c-f][3456]$/.test(piece.square));
  for(const pawn of pawns){
    const challenger=pawns.find(piece=>piece!.color!==pawn!.color &&
      board.attackers(pawn!.square,piece!.color).includes(piece!.square));
    if(!challenger)continue;
    const support=board.attackers(pawn!.square,pawn!.color).find(square=>board.get(square)?.type==='p');
    if(!support)continue;
    return [
      `${colorName(challenger!.color)}’s pawn on ${challenger!.square} attacks ${pawn!.square} and creates an exchange point in the center.`,
      `${colorName(pawn!.color)} supports ${pawn!.square} with the pawn on ${support}. A recapture with that pawn would keep a pawn on ${pawn!.square}.`,
    ];
  }
  return [];
}

export function recordedPositionContext(path:readonly string[],observation?:Observation):string[] {
  if(!path.length)return [];
  const board=replay(path);
  if(board.isGameOver())return [];
  if(!board.isCheck() && hasPawn(board,['d4'],'w') && hasPawn(board,['e5'],'w') &&
     hasPawn(board,['c6'],'b') && hasPawn(board,['d5'],'b')){
    const bishop=board.get('d3'),bishopPressure=bishop?.type==='b' && bishop.color==='w' && board.attackers('h7','w').includes('d3');
    const canOfferTrade=board.turn()==='b' && board.moves().includes('Ba6');
    return [
      'White’s d4-pawn supports e5, and the pawn on e5 controls f6. A timely ...c5 would attack the base on d4 and loosen that grip.',
      ...(bishopPressure ? [`White’s bishop on d3 points at h7.${canOfferTrade ? ' With ...Ba6, Black can offer to trade that bishop.':''}`]:[]),
    ];
  }
  const structure=!board.isCheck() && carlsbadPlans(board);
  if(structure)return structure;
  const tension=board.isCheck() ? []:centralTension(board);
  if(tension.length)return tension;

  const line=observation?.lines[0];
  if(!observation || observation.key!==analysisKey(path) || observation.fen!==board.fen() ||
     observation.depth<16 || !line?.move || line.depth!==observation.depth || line.pv[0]!==line.move || line.pv.length<2)return [];
  try {
    const steps=line.pv.slice(0,4).map(uci=>board.move(uci));
    const ideas=steps.slice(0,2).flatMap((move,index)=>{
      if(move.captured || /[+#]$/.test(move.san))return [];
      const prefix=[...path,...steps.slice(0,index).map(step=>step.san)];
      const idea=candidateIdea(prefix,move.lan);
      return idea ? [idea]:[];
    });
    const variation=formatPairs(groupVariation([...path,...steps.map(step=>step.san)],path.length));
    return [[`One checked continuation is ${variation}.`,...ideas].join(' ')];
  }catch{return [];}
}

export function recordedCandidateLines(path:readonly string[],observation?:Observation):StudyVariation[] {
  const root=replay(path);
  if(!observation || observation.key!==analysisKey(path) || observation.fen!==root.fen() || observation.depth<16)return [];
  return observation.lines.slice(0,2).flatMap(line=>{
    if(!line.move || line.depth!==observation.depth || line.pv[0]!==line.move)return [];
    try{
      const board=new Chess(root.fen());
      const [first,...tail]=line.pv.slice(0,6).map(uci=>board.move(uci));
      const after=new Chess(first.after);
      let idea=candidateIdea(path,first.lan);
      if(first.color==='b' && root.get('d3')?.type==='b' && root.get('d3')?.color==='w' && root.attackers('h7','w').includes('d3')){
        if(first.isKingsideCastle())idea='Black brings the king to safety and keeps both bishops. Watch how White uses the d3 bishop and h-pawn against the castled king.';
        if(first.piece==='b' && after.attackers('d3','b').includes(first.to)){
          idea=`${first.san} attacks the bishop on d3 and offers a chance to trade off the piece aiming at h7.`;
        }
      }
      const moves=[...path,first.san,...tail.map(move=>move.san)];
      return [{id:`recorded-${first.lan}`,label:first.san,start:path.length,moves,role:'variation' as const,idea,
        score:formatScore(line.score),check:{state:'ready' as const,known:moves.length,target:moves.length}}];
    }catch{return [];}
  });
}

function longestMatchingPrefix<T extends {moves:readonly string[]}>(moves:readonly string[],routes:readonly T[]):T|undefined {
  let match:T|undefined;
  for(const route of routes){
    if(route.moves.length>(match?.moves.length ?? 0) && route.moves.every((san,index)=>san===moves[index]))match=route;
  }
  return match;
}

function queenGambitNotes(moves:readonly string[]):string[]|undefined {
  const board=new Chess(),positions=new Set<string>();
  let triangle=false,pairedCPawns=false;
  for(const san of moves.slice(0,18)){
    const move=board.move(san);
    positions.add(positionKey(board));
    triangle ||= hasPawn(board,['c6'],'b') && hasPawn(board,['d5'],'b') && hasPawn(board,['e6'],'b');
    pairedCPawns ||= move.from==='b2' && move.to==='c3' && move.piece==='p' && move.captured==='b' && hasPawn(board,['c4'],'w');
  }
  if(positions.has(lasker))return [
    'In the Lasker Defense, Black plays ...h6 to bring White’s bishop to h4, then ...Ne4. Moving the knight off f6 opens the diagonal between the two bishops. Bxe7 Qxe7 trades one pair, and ...Nxc3 can trade another. Black gives up the advanced knight to simplify and free the remaining pieces.',
    'After ...Nxc3 bxc3, White’s c3-pawn supports d4. White can develop with Bd3 and castle, then look for e4 if the center is secure. Black can release the tension with ...dxc4 and use ...c5 to challenge d4. Watch who gets their central break in first.',
  ];
  if(positions.has(threeKnights))return [
    'The knights on c3 and f3 come out before White commits the e-pawn or the c1 bishop. Nc3 adds pressure to d5 and Nf3 controls e5. White can play Bg5, support d4 with e3, or exchange on d5 before filling in the rest of the setup.',
    'Black’s f6-knight helps hold d5. If Black’s bishop develops to e7, it can recapture on f6 after Bxf6. A bishop on d6 cannot make that recapture. When White can exchange on d5 and then pull the queen to f6, check whether the c3-knight can take on d5 with tempo.',
  ];
  if(!positions.has(queenGambitDeclined))return;
  return [
    'White uses c4 to challenge d5. Black’s ...e6 holds d5 and opens the f8 bishop’s diagonal, while the c8 bishop still needs a way into play. The early exchanges decide whether White can build a broad center or play against a fixed pawn on d5.',
    triangle
      ? 'Here Black added ...c6, so both flank pawns support d5. Black can later use ...c5 to challenge d4. White can look for e4 after developing, or exchange on d5 to see which black pawn takes back and what files open.'
      : 'Black can challenge d4 with ...c5 or develop and postpone the exchange. White can keep the pressure on d5 while developing, then decide when to exchange based on where Black’s pieces and pawns are.',
    ...(pairedCPawns ? ['In this game, ...Bxc3+ bxc3 gives White doubled c-pawns and keeps the bishop pair. The c3-pawn supports d4 and the half-open b-file gives a white rook a route toward b7. Black can try to make the c-pawns targets before White uses the extra central support.']:[]),
  ];
}

export function recordedOpeningNotes(moves:readonly string[]):string[] {
  if(isAlienGambit(moves))return [`White’s plan. ${alienPlans.white}`,`Black’s plan. ${alienPlans.black}`,alienPlans.watch];
  if(isAcceleratedMaroczy(moves)){
    const notes=maroczyRecordedNotes(moves);
    return [`White’s plan. ${maroczyPlans.white}`,`Black’s plan. ${maroczyPlans.black}`,
      notes[31] && moves[30]==='c5' ? 'In this game, compare 11...Bc6, when Black starts pressing e4, with 16.c5, when White loosens the bind to attack d6.':maroczyPlans.watch];
  }
  if(isEnglishAttack(moves))return [englishPlans.white,englishPlans.black,englishPlans.watch];
  if(acceptedMorra.every((san,index)=>san===moves[index]))return [
    'White offers the c-pawn to bring the knight out with Nxc3. After the exchange on c3, Black has an extra pawn, while White can use the open c-file and the half-open d-file. Bc4, Nf3 and castling get White’s pieces ready to use those files before Black finishes developing.',
    'Black can develop behind ...e6 and time a central break such as ...d5. Exchanges can make the extra pawn count, but they have to leave Black’s king and queen safe. White’s e5 can drive a knight off f6, so check the retreat squares and who benefits if the center opens.',
  ];
  if(charousek.every((san,index)=>san===moves[index])){
    const exchanged=moves[6]==='cxd5' && moves[7]==='exd5';
    return [
      'Black plays 3...Be7 before ...Nf6. If White exchanges on d5, Black can bring out the c8 bishop with ...Bf5 without giving White the usual Bg5 pin on a knight.',
      exchanged
        ? 'The exchange leaves White’s d4 and e-pawns facing Black’s d5 and c-pawns. White can prepare e4 with Nge2 and f3, or push b4–b5 against a pawn on c6.'
        : 'White can exchange on d5 or keep the pawn tension and develop. Black can finish development and look for ...c5 to challenge d4.',
      exchanged
        ? 'Black can reinforce d5 with ...c6 and look for ...c5 to challenge d4. Watch whether White gets e4 in first, and what the open files offer each side after the exchanges.'
        : 'Watch the c8 bishop and the timing of ...c5. The two sides can end up with different plans depending on who exchanges first.',
    ];
  }
  if(openPanov.every((san,index)=>san===moves[index]))return [
    'In the Open Variation, Black answers 2.c4 with 2...e5. White can develop with Nf3 and use d4 to challenge e5. Black can support e5 with ...d6 and develop behind that center.',
    'Watch the timing of White’s c5 and Black’s ...d5. With kingside castling, also check attacks on h3 and f4 when Black’s knight reaches g6 or the bishop has a clear diagonal toward h3.',
  ];
  const queenGambit=queenGambitNotes(moves);
  if(queenGambit)return queenGambit;
  const route=longestMatchingPrefix(moves,openingRouteSpecs);
  if(route){
    const plan=variationPlan(route.family,route.id);
    return [`White’s plan. ${plan.white}`,`Black’s plan. ${plan.black}`,plan.watch];
  }
  const lesson=openingLesson(moves);
  if(lesson && lesson.line.slice(0,Math.min(moves.length,lesson.line.length)).every((san,index)=>san===moves[index]))return [lesson.idea];
  return [];
}
