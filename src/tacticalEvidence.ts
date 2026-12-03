import {preparedForkSummary} from './preparedForkText';
import { Chess,type Color,type PieceSymbol,type Square } from 'chess.js';
import {formatScore,type MoveAssessment} from './analysis';
import {groupPlies,formatPairs} from './movePairs';
import {inspectExchange,type ExchangeLesson} from './exchangeLesson';
import {inspectConsequences,type Consequences} from './consequences';
import {kingDecoySummary} from './kingDecoy';

const values:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
export const pieceNames:Record<PieceSymbol,string>={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
export const other=(color:Color):Color=>color==='w' ? 'b' : 'w';
export const colorName=(color:Color)=>color==='w' ? 'White' : 'Black';
export interface Pin {square:Square;piece:PieceSymbol;king:Square;attacker:Square;attackerPiece:PieceSymbol;color:Color}
export interface TacticStep {
  san:string;lan:string;label:string;color:Color;piece:PieceSymbol;from:Square;to:Square;
  captured?:PieceSymbol;beforeFen:string;afterFen:string;check:boolean;mate:boolean;gain:number;
}
export interface TacticEvidence {
  beforeFen:string;afterFen:string;mover:Color;beneficiary:Color;san:string;label:string;from:Square;to:Square;
  steps:TacticStep[];pins:Pin[];materialGain:number;mate?:{winner:Color;moves:number};missedMate?:{winner:Color;moves:number};stalemate:boolean;
  chase?:{attacker:Square;target:Square;piece:PieceSymbol;retreat?:Square;abandoned?:Square};
  attacks?:{index:number;attacker:Square;piece:PieceSymbol;targets:{square:Square;piece:PieceSymbol}[];response?:TacticStep}[];
  exchanges?:{index:number;end:number;captured:PieceSymbol;lost:PieceSymbol;gain:number}[];
  comparison?:{bestSan:string;bestScore:string;playedScore:string;depth:number;bishopTrade?:{line:string;from:Square}};
  checkedContinuation?:boolean;
  exchangeLesson?:ExchangeLesson;
  consequences?:Consequences;
}
export function tacticLine(steps:readonly TacticStep[]):string {
  return formatPairs(groupPlies(steps.map(step=>({san:step.san,ply:(Number(step.beforeFen.split(' ')[5])-1)*2+(step.color==='w' ? 1:2)}))));
}
function material(board:Chess,color:Color) {
  return board.board().flat().reduce((sum,piece)=>sum+(piece ? values[piece.type]*(piece.color===color ? 1:-1):0),0);
}
export function absolutePins(board:Chess,color:Color):Pin[] {
  const pieces=board.board().flat().filter(piece=>piece!==null);
  const king=pieces.find(piece=>piece.color===color && piece.type==='k');if(!king)return [];
  const kx=king.square.charCodeAt(0)-97,ky=Number(king.square[1])-1;
  const result:Pin[]=[];
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
    let pinned:{square:Square;piece:PieceSymbol}|undefined;
    for(let x=kx+dx,y=ky+dy;x>=0 && x<8 && y>=0 && y<8;x+=dx,y+=dy) {
      const square=`${String.fromCharCode(97+x)}${y+1}` as Square,piece=board.get(square);
      if(!piece)continue;
      if(!pinned) {if(piece.color!==color)break;pinned={square,piece:piece.type};continue;}
      if(piece.color!==color && (piece.type==='q' || piece.type===(dx===0 || dy===0 ? 'r':'b')))
        result.push({...pinned,king:king.square,attacker:square,attackerPiece:piece.type,color});
      break;
    }
  }
  return result;
}

// Derive facts from a matched, completed engine line. Never infer a tactic from a score alone.
export function inspectTactic(assessment:MoveAssessment|undefined,checked?:{played?:readonly string[];best?:readonly string[]}):TacticEvidence|null {
  if(!assessment || assessment.best.depth<16 || assessment.played.depth!==assessment.best.depth || assessment.best.fen!==assessment.beforeFen || assessment.played.move!==assessment.move) return null;
  try {
    const before=new Chess(assessment.beforeFen),move=before.move(assessment.move);
    if(move.color!==assessment.mover || before.fen()!==assessment.afterFen)return null;
    const after=new Chess(assessment.afterFen),beneficiary=other(move.color),baseline=material(after,beneficiary);
    const steps:TacticStep[]=[];
    const pv=checked?.played ?? assessment.played.pv;
    if(pv.length && pv[0]!==move.lan)return null;
    const line=new Chess(assessment.afterFen);
    for(const uci of pv.slice(1)) {
      const beforeFen=line.fen(),number=Number(beforeFen.split(' ')[5]),item=line.move(uci);
      steps.push({san:item.san,lan:item.lan,label:`${number}${item.color==='w' ? '.':'...'}${item.san}`,color:item.color,piece:item.piece,from:item.from,to:item.to,captured:item.captured,
        beforeFen,afterFen:line.fen(),check:line.isCheck(),mate:line.isCheckmate(),gain:material(line,beneficiary)-baseline});
    }
    let chase:TacticEvidence['chase'];
    const first=steps[0];
    if(first && !first.check && !first.captured && first.color===beneficiary && new Chess(first.afterFen).get(move.to)?.color===move.color && new Chess(first.afterFen).attackers(move.to,beneficiary).includes(first.to)) {
      chase={attacker:first.to,target:move.to,piece:move.piece};
      const retreat=steps[1];
      if(retreat?.color===move.color && retreat.from===move.to) {
        chase.retreat=retreat.to;
        const retreated=new Chess(retreat.afterFen);
        for(const capture of steps.slice(2).filter(step=>step.color===beneficiary && step.captured)) {
          const original=after.get(capture.to),still=retreated.get(capture.to);
          if(original?.color===move.color && original.type===capture.captured && still?.color===move.color && still.type===original.type && after.attackers(capture.to,move.color).includes(move.to) && !retreated.attackers(capture.to,move.color).includes(retreat.to)) {chase.abandoned=capture.to;break;}
        }
      }
    }
    const raw=assessment.played.score,bestScore=assessment.best.lines[0]?.score;
    const attacks:NonNullable<TacticEvidence['attacks']>=[];
    const exchanges:NonNullable<TacticEvidence['exchanges']>=[];
    for(const [index,step] of steps.entries()) {
      if(step.color!==beneficiary)continue;
      if(!step.check && !step.captured) {
        const prior=new Chess(step.beforeFen),current=new Chess(step.afterFen);
        const fields=current.fen().split(' ');fields[1]=beneficiary;fields[3]='-';
        const possible=new Chess(fields.join(' ')).moves({square:step.to,verbose:true}).filter(item=>item.captured && item.captured!=='p');
        const targets=possible.filter(item=>!prior.attackers(item.to,beneficiary).includes(step.from)).map(item=>({square:item.to,piece:item.captured!}));
        if(targets.length)attacks.push({index,attacker:step.to,piece:step.piece,targets,response:steps[index+1]});
      }
      const reply=steps[index+1];
      if(step.captured && reply?.captured && reply.to===step.to && reply.color===move.color && values[step.captured]===values[reply.captured])
        exchanges.push({index,end:index+1,captured:step.captured,lost:reply.captured,gain:reply.gain-(steps[index-1]?.gain ?? 0)});
    }
    const bestBoard=new Chess(assessment.beforeFen),bestMove=assessment.best.lines[0]?.move;
    const comparison:TacticEvidence['comparison']=bestMove && bestScore ? {bestSan:bestBoard.move(bestMove).san,bestScore:formatScore(bestScore),playedScore:formatScore(raw),depth:assessment.best.depth}:undefined;
    if(comparison) {
      const alternative=new Chess(assessment.beforeFen),prefix=(checked?.best ?? assessment.best.lines[0].pv).slice(0,3).map(uci=>alternative.move(uci));
      if(prefix.length===3 && prefix[0].piece==='b' && prefix[1].piece==='b' && prefix[1].captured==='b' && prefix[2].captured==='b' && alternative.board().flat().filter(piece=>piece?.color===beneficiary && piece.type==='b').length===1)
        comparison.bishopTrade={from:prefix[1].from,line:formatPairs(groupPlies(prefix.map(item=>({san:item.san,ply:(Number(item.before.split(' ')[5])-1)*2+(item.color==='w' ? 1:2)}))))};
    }
    const result:TacticEvidence={beforeFen:assessment.beforeFen,afterFen:assessment.afterFen,mover:move.color,beneficiary,san:move.san,label:`${assessment.beforeFen.split(' ')[5]}${move.color==='w' ? '.':'...'}${move.san}`,from:move.from,to:move.to,
      steps,pins:absolutePins(after,move.color),chase,attacks,exchanges,comparison,exchangeLesson:inspectExchange(assessment.beforeFen,pv,checked?.best ?? assessment.best.lines[0]?.pv ?? []),checkedContinuation:!!checked,materialGain:steps.at(-1)?.gain ?? 0,mate:raw.kind==='mate' ? {winner:raw.winner,moves:raw.moves}:steps[0]?.mate ? {winner:steps[0].color,moves:1}:undefined,missedMate:bestScore?.kind==='mate' && bestScore.winner===move.color && raw.kind==='cp' ? {winner:bestScore.winner,moves:bestScore.moves}:undefined,stalemate:after.isStalemate()};
    result.consequences=inspectConsequences(result,checked?.best ?? assessment.best.lines[0]?.pv ?? []);
    return result;
  } catch {return null;}
}
function actor(color:Color,human?:Color,capital=false) {
  const word=human ? color===human ? 'you':'the computer' : colorName(color);
  return capital ? word[0].toUpperCase()+word.slice(1):word;
}
function possessive(color:Color,human?:Color) {return human ? color===human ? 'your':'the computer’s' : `${colorName(color)}’s`;}
function profitableCapture(evidence:TacticEvidence) {
  return evidence.steps.find((step,index)=>{
    if(step.color!==evidence.beneficiary || !step.captured)return false;
    let end=index;
    while(evidence.steps[end+1]?.captured)end++;
    return evidence.steps[end].gain>(evidence.steps[index-1]?.gain ?? 0);
  });
}
function pressureHint(evidence:TacticEvidence,human?:Color):string|undefined {
  const pressure=evidence.attacks?.find(attack=>attack.index===0);
  if(!pressure)return undefined;
  const target=pressure.targets.find(item=>item.square===pressure.response?.from) ?? pressure.targets[0];
  const queen=evidence.attacks?.find(attack=>attack.index>0 && attack.targets.some(item=>item.piece==='q' && item.square===attack.response?.from));
  return `After ${evidence.san}, watch ${possessive(evidence.mover,human)} ${pieceNames[target.piece]} on ${target.square}: ${actor(evidence.beneficiary,human)} can attack it with a ${pieceNames[pressure.piece]}.${queen ? ` There is also a follow-up attack on ${possessive(evidence.mover,human)} queen on ${queen.targets.find(item=>item.piece==='q')!.square}.`:''}`;
}
// A completed automatic comment needs a cause, not an evaluation paraphrase.
// Keep the exact answering move private until the learner requests the line.
export function tacticLead(evidence:TacticEvidence,human?:Color):string|null {
  const {san,mover,beneficiary}=evidence,who=actor(beneficiary,human),pieces=possessive(mover,human),facts=evidence.consequences;
  if(evidence.missedMate) {
    const king=new Chess(evidence.beforeFen).board().flat().find(item=>item?.type==='k' && item.color===beneficiary)?.square;
    return `${san} misses a forced mate against ${possessive(beneficiary,human)} king${king ? ` on ${king}`:''}.`;
  }
  if(evidence.stalemate)return `${san} causes stalemate by leaving the opposing king with no legal move and no check.`;
  if(evidence.mate?.winner===beneficiary) {
    const king=new Chess(evidence.afterFen).board().flat().find(item=>item?.type==='k' && item.color===mover)?.square;
    return `${san} allows a forced mating attack against ${pieces} king${king ? ` on ${king}`:''}.`;
  }
  if(facts?.kingDecoy)return `${san} leaves ${pieces} king open to a checking sacrifice. If the king takes, ${who} can use another check to set up an attack on the queen.`;
  if(facts?.checkingFork) {
    const fork=facts.checkingFork;
    if(fork.preparation)return `${san} lets ${who} prepare a ${pieceNames[fork.attacker]} fork of ${pieces} king and ${pieces} ${pieceNames[fork.piece]} on ${fork.target}.`;
    return `${san} allows the ${pieceNames[fork.attacker]} to check ${pieces} king and attack ${pieces} ${pieceNames[fork.piece]} on ${fork.target} at the same time.`;
  }
  if(facts?.queenRecapture)return `${san} lets ${who} open the center and gain development time against the queen if it recaptures.`;
  if(facts?.blockedKnightChallenge) {
    const idea=facts.blockedKnightChallenge;
    return `${san} blocks ${pieces} ${idea.pawn[0]}-pawn and lets ${who} reinforce the knight on ${idea.knight} with a central pawn instead of retreating.`;
  }
  if(facts?.missedPawnRecovery) {
    const idea=facts.missedPawnRecovery;
    return `${san} passes up recovering the pawn on ${idea.pawn}, letting ${who} exchange it${idea.check ? ' with check':''} and keep ${idea.pawnLead===1 ? 'the extra pawn':'the pawn advantage'}.`;
  }
  if(facts?.centralTempo)return `${san} lets ${who} gain central space and costs ${actor(mover,human)} development time, with the knight on ${facts.centralTempo.knight} retreating to its home rank.`;
  if(facts?.securedPawn) {
    const pawn=facts.securedPawn;
    return `${san} misses the chance to recover the pawn on ${pawn.square}, letting ${who} protect it with another pawn${pawn.extraPawn ? ' and keep the extra pawn':''}.`;
  }
  if(facts?.capture && (facts.capture.index===0 || facts.capture.movedPiece || facts.capture.abandonedDefender)) {
    const capture=facts.capture;
    if(capture.blockedDefender)return `${san} cuts off ${pieces} ${pieceNames[capture.blockedDefender.piece]} on ${capture.blockedDefender.square} from the ${pieceNames[capture.victim]} on ${capture.square}.`;
    if(capture.abandonedDefender)return `${san} removes the defender of ${pieces} ${pieceNames[capture.victim]} on ${capture.origin}, letting ${who} capture it for a material gain.`;
    return `${san} leaves ${pieces} ${pieceNames[capture.victim]} on ${capture.origin} vulnerable to a capture that wins material for ${who}.`;
  }
  if(evidence.exchangeLesson) {
    const pin=evidence.exchangeLesson.pin;
    return `${san} misses a better pawn exchange while the ${pieceNames[pin.piece]} on ${pin.square} is tied to the queen on ${pin.queen} by the ${pieceNames[pin.attackerPiece]} on ${pin.attacker}.`;
  }
  if(evidence.chase) {
    const chase=evidence.chase;
    return `${san} lets ${who} attack ${pieces} ${pieceNames[chase.piece]} on ${chase.target}${chase.abandoned ? ` and pull it away from defending ${chase.abandoned}`:''}.`;
  }
  const pressure=evidence.attacks?.find(attack=>attack.index===0);
  if(pressure) {
    const target=pressure.targets.find(item=>item.square===pressure.response?.from) ?? pressure.targets[0];
    const queen=evidence.attacks?.find(attack=>attack.index>0 && attack.targets.some(item=>item.piece==='q' && item.square===attack.response?.from));
    return `${san} lets ${who} attack ${pieces} ${pieceNames[target.piece]} on ${target.square}${queen ? ` and then the queen on ${queen.targets.find(item=>item.piece==='q')!.square}`:''}.`;
  }
  return null;
}
export function tacticQuestion(evidence:TacticEvidence):string|null {
  const facts=evidence.consequences;
  if(facts?.queenRecapture)return 'How could a knight develop with an attack on the queen after it recaptures?';
  if(facts?.blockedKnightChallenge)return `Can the knight on ${facts.blockedKnightChallenge.knight} be supported while gaining space in the center?`;
  if(facts?.missedPawnRecovery)return `What ${facts.missedPawnRecovery.check?'checking ':''}capture could the pawn on ${facts.missedPawnRecovery.pawn} make before it is recovered?`;
  if(facts?.centralTempo)return `What does the pawn advance gain besides attacking the knight, and what counter-threat would a pawn recapture create?`;
  if(facts?.securedPawn)return `Would you like to compare recovering the pawn on ${facts.securedPawn.square} before and after it gains support?`;
  if(evidence.exchangeLesson)return `How could the bishop on ${evidence.exchangeLesson.pin.attacker} be challenged before recapturing?`;
  if(facts?.checkingFork?.preparation)return `Which route could bring the ${pieceNames[facts.checkingFork.attacker]} into a fork of the king and ${pieceNames[facts.checkingFork.piece]}?`;
  if(facts?.checkingFork)return `How could the check and the attack on the ${pieceNames[facts.checkingFork.piece]} on ${facts.checkingFork.target} be prevented together?`;
  if(facts?.capture)return `What could have kept the ${pieceNames[facts.capture.victim]} on ${facts.capture.origin} safe?`;
  if(evidence.mate || evidence.missedMate) {
    const color=evidence.missedMate?.winner ? other(evidence.missedMate.winner):evidence.mover;
    const king=new Chess(evidence.afterFen).board().flat().find(item=>item?.type==='k' && item.color===color);
    return king ? `Would you like to examine the attack on the king on ${king.square}?`:null;
  }
  if(evidence.chase?.abandoned)return `What changes in the defense of ${evidence.chase.abandoned} when the ${pieceNames[evidence.chase.piece]} retreats?`;
  const attack=evidence.attacks?.find(item=>item.index===0),target=attack?.targets[0];
  return target ? `How could the attack on the ${pieceNames[target.piece]} on ${target.square} be answered?`:null;
}
export function tacticHint(evidence:TacticEvidence,human?:Color):string {
  const decoy=evidence.consequences?.kingDecoy;
  if(decoy)return `Look at ${possessive(evidence.beneficiary,human)} ${pieceNames[decoy.sacrifice.piece]} on ${decoy.sacrifice.from} and the pawn on ${decoy.sacrifice.to}. Where would the king land if it accepted a sacrifice?`;
  if(evidence.consequences?.queenRecapture)return `${tacticLead(evidence,human)} Look for a central exchange, then a knight development that gains time against the queen.`;
  if(evidence.consequences?.blockedKnightChallenge)return `${tacticLead(evidence,human)} Which pawn could support it while taking more central space?`;
  if(evidence.consequences?.missedPawnRecovery)return `${tacticLead(evidence,human)} What ${evidence.consequences.missedPawnRecovery.check?'checking ':''}capture is available to that pawn?`;
  if(evidence.consequences?.checkingFork?.preparation)return `${tacticLead(evidence,human)} Look for an approach that threatens both pieces; the first move need not be check.`;
  if(evidence.consequences?.centralTempo)return `${tacticLead(evidence,human)} Think about the central squares gained and the time needed to develop that knight again.`;
  if(evidence.consequences?.capture?.blockedDefender)return `${tacticLead(evidence,human)} What can ${actor(evidence.beneficiary,human)} take now?`;
  const who=actor(evidence.beneficiary,human);
  if(evidence.missedMate)return `${human && evidence.mover===human ? 'You had' : `${actor(evidence.mover,human,true)} had`} a forced mating opportunity before ${evidence.san}. Look for a check that limits the king’s escape squares.`;
  if(evidence.stalemate)return `${evidence.san} leaves ${actor(evidence.beneficiary,human)} with no legal moves, but the king isn’t in check. What does that mean for the result?`;
  if(evidence.mate?.winner===evidence.beneficiary) {
    const king=new Chess(evidence.afterFen).board().flat().find(piece=>piece?.type==='k' && piece.color===evidence.mover)?.square;
    return `${evidence.san} gives ${who} a mating opportunity. Look at the checks around ${possessive(evidence.mover,human)} king${king ? ` on ${king}`:''}—which escape squares are covered?`;
  }
  if(evidence.exchangeLesson) {
    const {pin}=evidence.exchangeLesson;
    return `${evidence.san} develops a piece, but the ${pieceNames[pin.piece]} on ${pin.square} is pinned to ${possessive(evidence.mover,human)} queen on ${pin.queen} by the ${pieceNames[pin.attackerPiece]} on ${pin.attacker}. How does that affect a recapture in the center?`;
  }
  if(evidence.chase) {
    const target=evidence.chase;
    const defense=target.abandoned ? ` It helps defend ${target.abandoned}; what happens to that defense if it moves?`:'';
    return `${evidence.san} puts the ${pieceNames[target.piece]} on ${target.target} where ${who} can attack it with ${possessive(evidence.beneficiary,human)} ${pieceNames[evidence.steps[0].piece]}.${defense} Can you find a move that makes it retreat?`;
  }
  const pressure=pressureHint(evidence,human);if(pressure)return pressure;
  const capture=profitableCapture(evidence);
  const target=capture && new Chess(evidence.afterFen).get(capture.to);
  if(capture && target?.color===evidence.mover && target.type===capture.captured) return `${evidence.san} leaves ${possessive(evidence.mover,human)} ${pieceNames[capture.captured!]} on ${capture.to} vulnerable. In the capture sequence I checked, ${who} comes out ahead even after the replies.`;
  const first=evidence.steps[0];
  if(first?.check) return `${evidence.san} allows a check against ${possessive(evidence.mover,human)} king. Look at the open lines toward the king—what can ${who} bring into the attack?`;
  return tacticLead(evidence,human) ?? '';
}
export function tacticSummary(evidence:TacticEvidence,human?:Color):string {
  const decoy=evidence.consequences?.kingDecoy;
  if(decoy)return kingDecoySummary(evidence.san,decoy,pieceNames[decoy.check.piece]);
  if(evidence.consequences?.centralTempo && !evidence.consequences.checkingFork) {
    const idea=evidence.consequences.centralTempo,first=evidence.steps[0],retreat=evidence.steps[idea.retreatIndex],recovery=idea.recovery;
    return `${first.label} gains central space and attacks the knight on ${idea.knight}. In this line, ${retreat.label} puts it back on its home rank.${recovery ? ` After ${tacticLine(evidence.steps.slice(recovery.start,recovery.end+1))}, ${recovery.equalMaterial?'material is equal again':'the pawn has been recovered'}, with an active queen on ${recovery.queen}.`:''} ${idea.alternative.move} instead puts a pawn on ${idea.alternative.pawn} that attacks the knight on ${idea.alternative.target}, giving counterplay.`;
  }
  const fork=evidence.consequences?.checkingFork,preparation=fork?.preparation;
  if(fork && preparation) {
    const check=evidence.steps[preparation.checkIndex],reply=evidence.steps[preparation.checkIndex+1],capture=evidence.steps[preparation.captureIndex];
    return preparedForkSummary({move:evidence.san,setup:evidence.steps[0].label,check:check.label,king:preparation.king,targetPiece:pieceNames[fork.piece],targetSquare:fork.target,reply:reply.label,capture:capture.label,capturePiece:preparation.capturePiece?pieceNames[preparation.capturePiece]:undefined,prevention:preparation.prevention});
  }
  if(evidence.consequences?.queenRecapture){const idea=evidence.consequences.queenRecapture;return `${tacticLead(evidence,human)} After ${idea.capture} ${idea.recapture}, ${idea.development} develops the knight from ${idea.from} while attacking the queen on ${idea.queen}. The queen recovers the pawn, but becomes a target for the developing knight.`;}
  if(evidence.consequences?.blockedKnightChallenge) {
    const idea=evidence.consequences.blockedKnightChallenge;
    return `${tacticLead(evidence,human)} ${idea.supportMove} gives the knight pawn support and gains central space. ${idea.recovery ? `Compare ${idea.recovery.line.join(' ')}: the pawn challenge attacks the knight, and in this line ${idea.recovery.line[2]} recovers the pawn on ${idea.recovery.square}.`:`The stronger pawn challenge was ${idea.challenge}, before the bishop blocked its path.`}`;
  }
  if(evidence.consequences?.missedPawnRecovery) {
    const idea=evidence.consequences.missedPawnRecovery;
    return `${tacticLead(evidence,human)} In ${idea.capture} ${idea.reply}, each side gives up one pawn, so ${idea.pawnLead===1 ? 'the existing extra pawn':'the existing pawn advantage'} remains. ${idea.recovery} would instead remove the advanced pawn immediately.`;
  }
  const first=evidence.steps[0],who=actor(evidence.beneficiary,human),pieces=possessive(evidence.mover,human);
  const lead=tacticLead(evidence,human);
  const capture=evidence.consequences?.capture;
  if(capture?.blockedDefender)return `${lead} ${colorName(evidence.beneficiary)} can now take it with ${first.label}.`;
  if(evidence.consequences?.securedPawn || evidence.consequences?.checkingFork || evidence.consequences?.capture && (evidence.consequences.capture.index===0 || evidence.consequences.capture.movedPiece || evidence.consequences.capture.abandonedDefender))return lead ?? '';
  if(evidence.missedMate)return `${evidence.san} misses a mating opportunity. Compare the mating line that was available before the move.`;
  if(evidence.stalemate)return `${evidence.san} causes stalemate: the king isn’t in check, but there is no legal move. The game is drawn.`;
  if(evidence.mate?.winner===evidence.beneficiary)return `${evidence.san} lets ${who} force mate${first ? `, starting with ${first.label}`:''}.`;
  if(evidence.exchangeLesson) {
    const lesson=evidence.exchangeLesson;
    return `${evidence.san} misses the chance to choose the pawn exchange. After ${lesson.exchange.label}, ${lesson.unsafe.label} would expose ${pieces} queen to ${lesson.punishment.label}; the shown line uses ${lesson.queenRecapture.label}, letting ${lesson.tempo.label} develop with an attack on the queen. ${lesson.development ? `With ${lesson.alternative.label}, it’s ${possessive(evidence.beneficiary,human)} queen that comes out, and ${lesson.development.label} develops with tempo.`:`Compare the central capture ${lesson.alternative.label} instead.`}`;
  }
  if(!first)return 'There isn’t a verified continuation to explain yet.';
  const parts:string[]=[];
  if(evidence.chase) {
    parts.push(`${first.label} attacks ${pieces} ${pieceNames[evidence.chase.piece]} on ${evidence.chase.target}.`);
    if(evidence.chase.abandoned)parts.push(`When it retreats in this line, it no longer defends ${evidence.chase.abandoned}.`);
  } else {
    const pressure=evidence.attacks?.find(attack=>attack.index===0);
    if(pressure) {
      const target=pressure.targets.find(item=>item.square===pressure.response?.from) ?? pressure.targets[0];
      parts.push(`${first.label} attacks ${pieces} ${pieceNames[target.piece]} on ${target.square}.`);
      const queen=evidence.attacks?.find(attack=>attack.index>0 && attack.targets.some(item=>item.piece==='q' && item.square===attack.response?.from));
      if(queen)parts.push(`${evidence.steps[queen.index].label} then attacks the queen.`);
    } else {
      parts.push(`Start with ${first.label}.`);
      const pin=evidence.pins[0];
      if(pin)parts.push(`The ${pieceNames[pin.piece]} on ${pin.square} is pinned to the king by the ${pieceNames[pin.attackerPiece]} on ${pin.attacker}.`);
      else if(first.captured && profitableCapture(evidence)?.lan===first.lan)parts.push(`${who[0].toUpperCase()+who.slice(1)} comes out ahead in the capture sequence shown.`);
      else return lead ?? '';
    }
  }
  if(evidence.comparison)parts.push(`Compare ${evidence.beforeFen.split(' ')[5]}${evidence.mover==='w' ? '.':'...'}${evidence.comparison.bestSan}.`);
  return parts.join(' ');
}

export function tacticExplanation(evidence:TacticEvidence,human?:Color,options:{includeLine?:boolean}={}):string {
  const decoy=evidence.consequences?.kingDecoy;
  if(decoy) {
    const detail=decoy.blocksSacrifice ? `${decoy.blocksSacrifice} was stronger because it cuts off the ${pieceNames[decoy.sacrifice.piece]}’s attack on ${decoy.sacrifice.to}.` : `The sacrifice draws the king away from its starting square if accepted. The checking tempo gives the ${pieceNames[decoy.check.piece]} a route to attack the queen.`;
    return options.includeLine===false ? detail:`${tacticSummary(evidence,human)} ${detail}`;
  }
  if(evidence.consequences?.centralTempo && !evidence.consequences.checkingFork) {
    const idea=evidence.consequences.centralTempo;
    const detail=`The pawn on ${idea.pawn} still controls ${idea.knight}, so the retreat has cost development time and made the knight’s usual square harder to use.${idea.recovery ? ' The illustrated exchange trades one knight on each side and recovers the pawn; it does not win a knight outright.':''} After the alternative pawn recapture, the same advance could be answered by ${idea.alternative.capture}, taking the knight on ${idea.alternative.target}. That counter-threat is the important difference. These are possible continuations, not forced replies.`;
    return options.includeLine===false ? detail:`${tacticSummary(evidence,human)} ${detail}`;
  }
  const fork=evidence.consequences?.checkingFork,preparation=fork?.preparation;
  if(fork && preparation) {
    const support=preparation.support,check=evidence.steps[preparation.checkIndex];
    const detail=`${support ? `The pawn on ${support.pawn} supports the ${pieceNames[fork.attacker]} on ${check.to}: ${support.capture} could be answered by ${support.recapture}, taking the queen. `:''}The ${pieceNames[fork.attacker]} attacks the king and ${pieceNames[fork.piece]} together, so the check has to be answered while the other piece is threatened. This is an illustrative continuation; other replies are possible.`;
    return options.includeLine===false ? detail:`${tacticSummary(evidence,human)} ${detail}`;
  }
  if(evidence.consequences?.missedPawnRecovery) {
    const idea=evidence.consequences.missedPawnRecovery;
    const detail=`${idea.check ? `${idea.capture} gives check, so the king's safety must be addressed immediately. `:''}The recapture ${idea.reply} in this line takes the pawn only after it has captured on ${idea.square}. Before ${evidence.san}, ${idea.recovery} could have taken it on ${idea.pawn} with the piece from ${idea.from}. Other replies to ${idea.capture} are possible; this is one illustrative continuation.`;
    return options.includeLine===false ? detail:`${tacticSummary(evidence,human)} ${detail}`;
  }
  if(evidence.consequences?.blockedKnightChallenge) {
    const idea=evidence.consequences.blockedKnightChallenge;
    const detail=`${idea.exchange ? `After ${idea.supportMove}, ${idea.exchange.join(' ')} would exchange the bishop for the supported knight and bring the supporting pawn into the center. `:''}These are possible continuations, not forced replies.`;
    return options.includeLine===false ? detail:`${tacticSummary(evidence,human)} ${detail}`;
  }
  if(evidence.consequences?.queenRecapture){const idea=evidence.consequences.queenRecapture;return `The pawn can be recaptured: ${idea.capture} ${idea.recapture} restores the material balance of that exchange. The drawback is ${idea.development}, developing a knight to ${idea.to} with an attack on the queen on ${idea.queen}. This illustrates a possible queen recapture; the opponent can choose a different plan. ${evidence.comparison?`Compare ${evidence.comparison.bestSan} before ${evidence.san}, settling the central exchange first.`:''}`;}
  const who=actor(evidence.beneficiary,human),pieces=possessive(evidence.mover,human);
  const first=evidence.steps[0];
  const blocked=evidence.consequences?.capture?.blockedDefender;
  if(blocked)return `After ${first.label}, the ${pieceNames[blocked.piece]} on ${blocked.square} can’t recapture through its own piece on ${evidence.to}.`;
  if(evidence.consequences?.securedPawn) {
    const pawn=evidence.consequences.securedPawn;
    return `${tacticLead(evidence,human)} The pawn on ${pawn.defender} now defends ${pawn.square}; trying ${pawn.recapture} is met by ${pawn.reply}, taking the recapturing piece. Recovering the pawn before it gained that support was the stronger opportunity.`;
  }
  if(evidence.consequences?.checkingFork)return `${tacticLead(evidence,human)} The king must respond to the check, while the other piece is also under attack; the checked continuation shows the resulting material gain.`;
  if(evidence.missedMate)return `${human && evidence.mover===human ? 'You had' : `${actor(evidence.mover,human,true)} had`} a mating line before ${evidence.san}, but this move lets that chance slip. We can compare it with the mating continuation that was available.`;
  if(evidence.stalemate)return `${evidence.san} causes stalemate: ${actor(evidence.beneficiary,human)} ${human===evidence.beneficiary ? 'have':'has'} no legal move and the king isn’t in check. The game is drawn.`;
  if(evidence.exchangeLesson) {
    const lesson=evidence.exchangeLesson;
    return `The pin is to the queen, not the king: ${lesson.unsafe.label} is legal, but ${lesson.punishment.label} takes the queen on ${lesson.pin.queen}. ${lesson.tempo.label} attacks the queen on ${lesson.queenRecapture.to}, gaining time for development. ${lesson.development ? `In the alternative, ${lesson.development.label} attacks the opposing queen instead. `:''}${evidence.comparison ? `The original comparison was ${lesson.alternative.label} (${evidence.comparison.bestScore}) versus ${evidence.label} (${evidence.comparison.playedScore}). The concrete difference is the recapture problem and which side develops against the opposing queen, rather than a material loss in the main line.`:''}`;
  }
  const parts:string[]=[];
  const exchange=evidence.exchanges?.find(item=>item.gain===0 && item.captured==='b' && item.lost==='n');
  const exchangeText=()=>`${tacticLine(evidence.steps.slice(exchange!.index,exchange!.end+1))} exchanges a bishop for a knight. The knight is recaptured, leaving the material balance unchanged.`;
  let exchangeExplained=false;
  if(evidence.mate?.winner===evidence.beneficiary) parts.push(`${evidence.san} lets ${who} force mate${first ? `, starting with ${first.san}`:''}.`);
  else if(evidence.chase && first) {
    const target=evidence.chase;
    parts.push(`${evidence.san} lets ${who} play ${first.san}, attacking ${pieces} ${pieceNames[target.piece]} on ${target.target}.`);
    if(target.retreat && target.abandoned)parts.push(`In this line the ${pieceNames[target.piece]} retreats to ${target.retreat} and no longer defends ${target.abandoned}. That matters when ${who} ${human && evidence.beneficiary===human ? 'take':'takes'} on ${target.abandoned} later in the line.`);
    else if(target.retreat)parts.push(`The ${pieceNames[target.piece]} retreats to ${target.retreat} in the continuation we’re examining.`);
  } else if(evidence.attacks?.some(attack=>attack.index===0)) {
    for(const attack of evidence.attacks.filter(attack=>attack.index===0 || attack.targets.length>=2 || attack.targets.some(target=>target.piece==='q' && (target.square===attack.response?.from || attack.response?.to===attack.attacker && !!attack.response.captured))).slice(0,3)) {
      if(exchange && !exchangeExplained && exchange.end<attack.index) {parts.push(exchangeText());exchangeExplained=true;}
      const target=attack.targets.find(item=>item.square===attack.response?.from) ?? attack.targets[0],step=evidence.steps[attack.index];
      const targets=attack.targets.length>1 ? attack.targets.map(item=>`${pieceNames[item.piece]} on ${item.square}`).join(' and '):`${pieceNames[target.piece]} on ${target.square}`;
      parts.push(`${attack.index===0 ? `After ${evidence.san}, `:'Then '}${step.san} ${attack.targets.length>1 ? 'forks':'attacks'} ${pieces} ${targets}.`);
      if(attack.response && (attack.response.from===target.square || attack.response.to===attack.attacker && attack.response.captured===attack.piece)) {
        if(attack.response.to===attack.attacker && attack.response.captured===attack.piece) {
          parts.push(`${attack.response.san} removes the attacking ${pieceNames[attack.piece]}.`);
          const recapture=evidence.steps[attack.index+2];
          if(recapture?.captured===attack.response.piece && recapture.to===attack.attacker)parts.push(`${recapture.san} then recaptures the ${pieceNames[attack.response.piece]}.`);
        } else parts.push(`${attack.response.san} gets the ${pieceNames[attack.response.piece]} out of the attack.`);
      }
    }
  } else if(first?.captured && profitableCapture(evidence)?.lan===first.lan) parts.push(`${evidence.san} allows ${first.san}: ${who} can take the ${pieceNames[first.captured]} on ${first.to}.`);
  else if(first?.check)parts.push(`${evidence.san} allows ${first.san}, a check against ${pieces} king.`);
  else if(first && tacticLead(evidence,human))parts.push(tacticLead(evidence,human)!);
  else return '';
  const relevant=evidence.pins.find(pin=>pin.square===evidence.chase?.abandoned || evidence.steps.some(step=>step.color===evidence.beneficiary && step.captured && step.to===pin.square));
  if(relevant)parts.push(`At the start, the ${pieceNames[relevant.piece]} on ${relevant.square} is pinned to the king on ${relevant.king} by ${possessive(evidence.beneficiary,human)} ${pieceNames[relevant.attackerPiece]} on ${relevant.attacker}; moving off that line would expose the king.`);
  if(exchange && !exchangeExplained)parts.push(exchangeText());
  const final=new Chess(evidence.steps.at(-1)?.afterFen ?? evidence.afterFen);
  const count=(color:Color,type:PieceSymbol)=>final.board().flat().filter(piece=>piece?.color===color && piece.type===type).length;
  if(exchange && count(evidence.beneficiary,'b')===2 && count(evidence.beneficiary,'n')===0 && count(evidence.mover,'b')===0 && count(evidence.mover,'n')===2)
    parts.push(`The resulting minor pieces are ${possessive(evidence.beneficiary,human)} two bishops against ${possessive(evidence.mover,human)} two knights.`);
  if(evidence.materialGain>0 && !evidence.mate)parts.push(`By the end of this continuation, ${who} ${human && evidence.beneficiary===human ? 'have':'has'} gained ${evidence.materialGain===1 ? 'a pawn’s worth of material':`${evidence.materialGain} points of material`} compared with the position just after ${evidence.san}.`);
  const decisive=evidence.materialGain>0 ? evidence.steps.find((step,index)=>step.color===evidence.beneficiary && step.captured && step.gain>=evidence.materialGain && evidence.steps.slice(index).every(later=>later.gain>=evidence.materialGain)) : undefined;
  if(decisive && evidence.steps.indexOf(decisive)>=6)parts.push(`Follow the line through ${decisive.label}: ${who} ${human===evidence.beneficiary ? 'take':'takes'} the ${pieceNames[decisive.captured!]} on ${decisive.to}, and that material gain remains at the end of the line.`);
  if(evidence.comparison && !evidence.mate)parts.push(`The stronger alternative was ${evidence.beforeFen.split(' ')[5]}${evidence.mover==='w' ? '.':'...'}${evidence.comparison.bestSan}: ${evidence.comparison.bestScore}, compared with ${evidence.comparison.playedScore} after ${evidence.san}, from White’s perspective.`);
  if(evidence.comparison?.bishopTrade)parts.push(`In the comparison line ${evidence.comparison.bishopTrade.line}, ${who} ${human===evidence.beneficiary ? 'give':'gives'} up the bishop from ${evidence.comparison.bishopTrade.from} and ${human===evidence.beneficiary ? 'have':'has'} only one bishop left.`);
  if(options.includeLine!==false && evidence.steps.length)parts.push(`${evidence.checkedContinuation ? 'One checked continuation':'One engine line'} is ${tacticLine(evidence.steps.slice(0,6))}.${evidence.mate ? '':' Other replies are possible; this shows the idea, not a forced script.'}`);
  return parts.join(' ');
}
export function tacticStepText(evidence:TacticEvidence,index:number,human?:Color):string {
  const step=evidence.steps[index];if(!step)return '';
  const who=actor(step.color,human,true),takes=human && step.color===human ? 'take':'takes';
  const parts=[step.captured ? `${step.label}: ${who} ${takes} the ${pieceNames[step.captured]} on ${step.to}.` : `${step.label}: ${who} ${human && step.color===human ? 'move':'moves'} the ${pieceNames[step.piece]} to ${step.to}.`];
  const decoy=evidence.consequences?.kingDecoy;
  if(step===decoy?.acceptance)parts.push(`This takes the offered ${pieceNames[decoy.sacrifice.piece]} and leaves the king on ${step.to}, where another check is available.`);
  if(step===decoy?.attack)parts.push(`From ${step.to} the ${pieceNames[step.piece]} attacks the queen on ${decoy.capture.to}.`);
  const support=evidence.consequences?.blockedKnightChallenge;
  if(support && index===0)parts.push(`The pawn on ${support.support} now supports the knight on ${support.knight}, so the bishop's attack does not make it retreat. The pawn also gains central space.`);
  const recovery=evidence.consequences?.missedPawnRecovery;
  if(recovery && index===0)parts.push(`The advanced pawn captures before it can be recovered${recovery.check ? ', with check':''}.`);
  if(recovery && index===1)parts.push(`That completes a one-for-one pawn trade. ${actor(evidence.beneficiary,human,true)} ${human===evidence.beneficiary?'keep':'keeps'} ${recovery.pawnLead===1 ? 'the existing extra pawn':'the existing pawn advantage'}; the trade itself has not won another pawn.`);
  const fork=evidence.consequences?.checkingFork,preparation=fork?.preparation;
  if(fork && preparation) {
    if(index===0)parts.push(`This prepares ${evidence.steps[preparation.checkIndex].san}, a fork of the king and ${pieceNames[fork.piece]} on ${fork.target}.`);
    if(index===preparation.checkIndex)parts.push(`The ${pieceNames[fork.attacker]} now attacks the king on ${preparation.king} and ${pieceNames[fork.piece]} on ${fork.target} together.${preparation.support ? ` The pawn on ${preparation.support.pawn} supports it.`:''}`);
    if(index===preparation.captureIndex)parts.push(preparation.capturePiece ? `This recaptures the ${pieceNames[preparation.capturePiece]} after it took the checking ${pieceNames[fork.attacker]}.`:`This takes the ${pieceNames[fork.piece]} threatened by the checking fork.`);
  }
  const tempo=evidence.consequences?.centralTempo;
  if(tempo) {
    if(index===0)parts.push(`This gains central space as well as attacking the knight on ${tempo.knight}, so the opponent has to reckon with a threat while developing.`);
    if(index===tempo.retreatIndex)parts.push(`The knight is back on its home rank, while the pawn on ${tempo.pawn} still controls ${tempo.knight}. This is the development time the recapture gave away.`);
    if(index===tempo.recovery?.end)parts.push(`${tempo.recovery.equalMaterial?'Material is equal again':'The pawn has been recovered'}. The advantage is the advanced center and active queen, while the opposing knight has returned home.`);
  }
  const lesson=evidence.exchangeLesson;
  if(lesson && step.lan===lesson.exchange.lan)parts.push(`The ${pieceNames[lesson.pin.piece]} on ${lesson.pin.square} cannot recapture safely: ${lesson.unsafe.label} exposes the queen to ${lesson.punishment.label}.`);
  if(lesson && step.lan===lesson.queenRecapture.lan)parts.push(`The queen recaptures because the ${pieceNames[lesson.pin.piece]} recapture would expose it. Now watch how the queen becomes a target for development.`);
  if(lesson && step.lan===lesson.tempo.lan)parts.push(`That develops a piece while attacking the queen on ${lesson.queenRecapture.to}. This is the tempo the central exchange has given away.`);
  if(index===0 && evidence.chase)parts.push(`That attacks the ${pieceNames[evidence.chase.piece]} on ${evidence.chase.target}.`);
  if(index===1 && evidence.chase?.retreat && evidence.chase.abandoned)parts.push(`The ${pieceNames[evidence.chase.piece]} no longer defends ${evidence.chase.abandoned}.`);
  if(!(index===0 && evidence.chase)) {
    const attack=evidence.attacks?.find(item=>item.index===index);
    if(attack)parts.push(`It attacks ${possessive(evidence.mover,human)} ${attack.targets.map(item=>`${pieceNames[item.piece]} on ${item.square}`).join(' and ')}.`);
  }
  const exchange=evidence.exchanges?.find(item=>item.end===index && item.gain===0);
  if(exchange)parts.push(`That completes an even exchange of ${pieceNames[exchange.captured]} for ${pieceNames[exchange.lost]}.`);
  const board=new Chess(step.afterFen);
  const pin=absolutePins(board,evidence.mover).find(item=>{
    const kx=item.king.charCodeAt(0),ky=Number(item.king[1]),ax=item.attacker.charCodeAt(0)-kx,ay=Number(item.attacker[1])-ky;
    const offLine=ax*(Number(step.to[1])-ky)!==ay*(step.to.charCodeAt(0)-kx);
    return step.color===evidence.beneficiary && offLine && board.attackers(step.to,evidence.mover).includes(item.square);
  });
  if(pin)parts.push(`The ${pieceNames[pin.piece]} on ${pin.square} is pinned to the king, so it can’t capture on ${step.to}.`);
  if(step.mate)parts.push('That is checkmate.');else if(step.check)parts.push('It gives check.');
  if(index===evidence.steps.length-1 && evidence.materialGain>0 && !step.mate)parts.push(`${actor(evidence.beneficiary,human,true)} ${human && evidence.beneficiary===human ? 'have':'has'} gained ${evidence.materialGain===1 ? 'a pawn’s worth of material':`${evidence.materialGain} points of material`} in this line.`);
  return parts.join(' ');
}
