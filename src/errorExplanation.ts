import {Chess,type Color,type Square} from 'chess.js';
import type {MoveAssessment} from './analysis';
import {criticalMoment,errorGrade} from './criticalMoments';
import {inspectTactic,tacticLead,tacticHint,tacticSummary,tacticExplanation,pieceNames,colorName,type TacticEvidence} from './tacticalEvidence';
import {captureQueenTrade,checkedKingAttack} from './positionPlan';
import {replay} from './game';
import {positionalComparison} from './positionalComparison';
import {alienSacrifice,isAlienGambit} from './alienGambit';
import {queenPins} from './exchangeLesson';

export interface ErrorExplanation {lead:string;hint:string;summary:string;details:string;alternative?:string;reply?:string;followUp?:string;preferSummary?:boolean}

function rookPinChase(assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
 const [attack,retreat,next]=facts.steps;
 if(facts.chase?.piece!=='r' || attack?.piece!=='n' || attack.check || attack.captured ||
    retreat?.piece!=='r' || retreat.from!==facts.to || retreat.captured || facts.chase?.retreat!==retreat.to)return;
 const after=new Chess(facts.afterFen),pin=queenPins(after,attack.color).find(item=>item.attacker===facts.to);
 if(!pin || pin.piece!=='p' || after.attackers(facts.to,attack.color).includes(attack.from))return;
 const stillPinned=(board:Chess)=>queenPins(board,attack.color).some(item=>item.square===pin.square && item.queen===pin.queen);
 const capturePosition=attack.afterFen.split(' ');
 capturePosition[1]=attack.color;
 capturePosition[3]='-';
 if(!new Chess(capturePosition.join(' ')).moves({square:attack.to,verbose:true}).some(move=>move.to===facts.to && move.captured==='r') ||
    !stillPinned(new Chess(attack.afterFen)) || stillPinned(new Chess(retreat.afterFen)))return;
 const best=assessment.best.lines[0];
 if(!best.move || best.pv[0]!==best.move || best.depth!==assessment.best.depth)return;
 const better=new Chess(facts.beforeFen).move(best.move),betterBoard=new Chess(better.after);
 if(betterBoard.get(facts.to)?.color===assessment.mover && betterBoard.get(facts.to)?.type==='r')return;
 const opponent=colorName(attack.color),owner=colorName(retreat.color);
 const lead=`${facts.san} puts ${owner}’s rook on ${facts.to}, where ${attack.label} hits it with tempo.`;
 const detail=`In the checked line, ${retreat.label} spends another turn moving the rook and releases the pin on the ${pin.square}-pawn. Once the rook leaves the line, advancing that pawn no longer uncovers an attack from the rook on the queen on ${pin.queen}.`;
 const alternative=`${facts.label.slice(0,-facts.san.length)}${better.san} leaves no rook on ${facts.to} for that knight jump to attack.`;
 const followUp=next?.piece==='p' && !next.captured && new Chess(next.afterFen).attackers(next.to,attack.color).includes(attack.to)
  ? `After ${retreat.label}, ${opponent} has time for ${next.label}. The knight on ${attack.to} supports the pawn on ${next.to}. The same knight move both chased the rook and helped the pawn advance.`
  : `${attack.label} gains time because ${owner} answers the threat with ${retreat.label}. The rook’s pressure on the queen through ${pin.square} ends with that retreat. ${alternative}`;
 return {lead,hint:`Look for a knight jump that attacks the rook on ${facts.to}, and check what the rook stops doing if it retreats.`,
  summary:`${lead} ${detail} ${alternative}`,details:detail,alternative,followUp,preferSummary:true};
}

function discoveredCheckExposure(assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
 const root=new Chess(facts.beforeFen),played=root.moves({verbose:true}).find(move=>move.lan===assessment.move);
 const [setup,retreat]=facts.steps;
 if(played?.piece!=='k' || played.captured || !setup || setup.captured || setup.check ||
    !['b','q','r'].includes(setup.piece) || retreat?.piece!=='k' || retreat.to!==played.from)return;
 const best=assessment.best.lines[0];
 if(!best.move || best.depth!==assessment.best.depth || best.pv[0]!==best.move)return;
 const better=root.move(best.move),afterSetup=new Chess(setup.afterFen),afterBetter=new Chess(better.after);
 const side=colorName(setup.color);
 for(const knight of afterSetup.board().flat()){
  if(knight?.type!=='n' || knight.color!==setup.color || !afterSetup.attackers(knight.square,setup.color).includes(setup.to) ||
     !afterBetter.attackers(knight.square,played.color).includes(better.to))continue;
  const revealed=new Chess(setup.afterFen);
  revealed.remove(knight.square);
  if(!revealed.attackers(played.to,setup.color).includes(setup.to))continue;
  // Replay a legal waiting reply only to illustrate the threat if the king stays.
  const example=afterSetup.moves({verbose:true}).filter(reply=>reply.piece!=='k' && !reply.captured).flatMap(reply=>
   new Chess(reply.after).moves({square:knight.square,verbose:true}).filter(jump=>jump.captured && /[+#]$/.test(jump.san) &&
    new Chess(jump.after).attackers(played.to,setup.color).includes(setup.to)))[0];
  if(!example)continue;
  const lead=`${played.san} walks into a discovered-check setup. ${setup.label} guards the knight on ${knight.square} and lines up the ${pieceNames[setup.piece]} with the king.`;
  const alternative=`${better.san} keeps the king on ${played.from} and immediately attacks the knight on ${knight.square}.`;
  const response=new Chess(better.after).moves({square:knight.square,verbose:true}).find(move=>move.lan===best.pv[1]);
  const recapture=response && new Chess(response.after).moves({square:better.to,verbose:true}).find(move=>move.lan===best.pv[2] && move.captured==='n');
  const details=`When the knight moves away, the ${pieceNames[setup.piece]} can give check. A capture such as ${example.san} is the danger if the king stays on ${played.to}. In the checked line ${retreat.label} steps off the diagonal, giving ${side} time to activate the ${pieceNames[setup.piece]}.`;
  const compare=response && recapture ? `${alternative} After ${response.san} ${recapture.san}, that knight is off the board.`:alternative;
  return {lead,summary:`${lead} ${details} ${compare}`,details:compare,alternative,preferSummary:true,hint:`Look at the line from ${setup.to} to the king and the knight in between.`};
 }
}

function advancedPawnSquare(from:Square,color:Color):Square|undefined {
  if(!/^[de]$/.test(from[0]) || from[1] !== (color==='w'?'4':'5'))return;
  return `${from[0]}${color==='w'?'5':'4'}` as Square;
}

function wingMoveTempo(moves:readonly string[],assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
  if(facts.mate || facts.missedMate)return;
  const played=replay(moves).history({verbose:true}).at(-1);
  const [advance,development,attack,bishopReply]=facts.steps;
  if(played?.piece!=='p' || played.captured || !/^[abgh]/.test(played.from) ||
     advance?.piece!=='p' || advance.captured || Math.abs(Number(advance.from[1])-Number(advance.to[1]))!==2 ||
     development?.piece!=='b' || development.captured || development.from[1] !== (development.color==='w'?'1':'8') ||
     attack?.piece!=='n' || attack.captured || bishopReply?.piece!=='b' || bishopReply.from===development.to)return;
  const pawn=advancedPawnSquare(advance.to,advance.color);
  if(!pawn)return;
  const root=new Chess(facts.beforeFen),extra=root.get(pawn),defendedBishop=new Chess(attack.beforeFen).get(bishopReply.from);
  const attacked=new Chess(attack.afterFen),afterReply=new Chess(bishopReply.afterFen);
  if(extra?.type!=='p' || extra.color!==advance.color || afterReply.get(pawn)?.color!==advance.color ||
     afterReply.get(pawn)?.type!=='p' || defendedBishop?.color!==played.color || defendedBishop.type!=='b' ||
     !attacked.attackers(bishopReply.from,advance.color).includes(attack.to))return;
  const ownBishop=`${advance.from[0]==='d'?'c':'f'}${advance.color==='w'?'1':'8'}` as Square;
  const opened=new Chess(advance.afterFen);
  if(opened.get(ownBishop)?.type!=='b' || opened.get(ownBishop)?.color!==advance.color ||
     !opened.attackers(advance.from,advance.color).includes(ownBishop))return;
  const best=assessment.best.lines[0];
  if(!best.move || best.depth!==assessment.best.depth || best.pv[0]!==best.move)return;
  const alternative=new Chess(facts.beforeFen);
  let better;
  let recovery;
  try {
    const line=best.pv.slice(0,5).map(uci=>alternative.move(uci));
    better=line[0];
    recovery=line.find(move=>move.color===played.color && move.to===pawn && move.captured==='p');
  }catch{return;}
  if(!better || !recovery || alternative.get(pawn)?.color!==played.color)return;
  const side=played.color==='b'?'Black':'White',learner=advance.color==='w'?'White':'Black';
  const lead=`${played.san} spends a move on the wing. ${learner} can build a center and gain time by attacking the bishop on ${bishopReply.from}, while holding on to the pawn on ${pawn} in the checked line.`;
  const reply=`${advance.label} claims space and opens a diagonal for the bishop on ${ownBishop}. If ${side} develops with ${development.san}, the knight can attack the bishop on ${bishopReply.from}.`;
  return {lead,hint:`${lead} Look for a pawn advance that frees the bishop on ${ownBishop}.`,reply,
    summary:`${played.san} spends a move on the wing. ${reply} In this line, ${learner} still has the pawn on ${pawn}.`,
    followUp:`With ${better.san} first, ${side} can recover the pawn on ${pawn} sooner in the stronger line. After ${played.san}, advancing the pawn on ${advance.from} can free the bishop on ${ownBishop}. Then look for a way to make the bishop on ${bishopReply.from} move again.`,
    details:`In the stronger line, ${side} regains the pawn on ${pawn} with ${recovery.san}. After ${advance.label} ${development.san} ${attack.san}, ${bishopReply.san} moves the attacked bishop again and the pawn on ${pawn} is still in place.`};
}

function openedBishopDiagonal(moves:readonly string[],assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
  if(facts.mate || facts.missedMate)return;
  const before=replay(moves.slice(0,-1)),after=replay(moves),played=after.history({verbose:true}).at(-1);
  const [capture,recapture,followUp]=facts.steps;
  if(played?.piece!=='n' || played.captured || capture?.piece!=='b' || capture.captured!=='b' ||
     recapture?.piece!=='q' || recapture.captured!=='b' || recapture.to!==capture.to ||
     !before.attackers(played.from,capture.color).includes(capture.from) ||
     before.attackers(capture.to,capture.color).includes(capture.from))return;
  // Compare the same bishop's ray when the knight stays put.
  const alternative=new Chess(before.fen());
  const best=assessment.best.lines[0];
  if(!best.move || best.pv[0]!==best.move || best.depth!==assessment.best.depth)return;
  const better=alternative.moves({verbose:true}).find(move=>move.lan===best.move);
  const home=assessment.mover==='w' ? '1':'8';
  if(better?.piece!=='p' || better.captured || !/^[de][45]$/.test(better.to) ||
     !/^[de][27]$/.test(better.from))return;
  alternative.move(better.lan);
  const replies=alternative.moves({verbose:true});
  if(replies.some(move=>move.lan===capture.lan))return;
  const bishopSquare=`${better.from[0]==='d'?'c':'f'}${home}` as Square;
  if(before.get(bishopSquare)?.type!=='b' || before.get(bishopSquare)?.color!==assessment.mover ||
     !alternative.attackers(better.from,assessment.mover).includes(bishopSquare))return;
  const opponent=assessment.mover==='w' ? 'Black':'White';
  const label=`${Math.ceil(moves.length/2)}${assessment.mover==='w'?'.':'...'}${better.san}`;
  const advance=followUp?.piece==='p' && !followUp.captured &&
    alternative.attackers(followUp.to,assessment.mover).includes(played.from) &&
    !after.attackers(followUp.to,assessment.mover).includes(played.to)
    ? ` In one checked line, ${opponent} follows with ${followUp.label}, advancing onto a square the knight used to control.`:'';
  const takesKnight=replies.find(move=>move.from===capture.from && move.to===played.from && move.captured==='n');
  const bishopRecapture=takesKnight && new Chess(takesKnight.after).moves({verbose:true}).find(move=>move.to===played.from && move.piece==='b' && move.captured==='b');
  const exchange=takesKnight && bishopRecapture
    ? ` If ${opponent} takes the knight with ${takesKnight.san}, ${bishopRecapture.san} recaptures with the bishop.`:'';
  const lead=`${played.san} clears ${played.from}, letting ${opponent} trade bishops on ${capture.to} and draw the queen away from its starting square.`;
  return {lead,hint:`${lead} Look for a way to open the center while keeping the knight on ${played.from}.`,
    summary:`${lead} After ${capture.label} ${recapture.san}, the central pawn is still on ${better.from}.${advance}`,
    details:`Before moving a knight that’s under attack, check which lines it’s blocking. Here it keeps the bishop on ${capture.from} from reaching ${capture.to}.`,
    alternative:`${label} puts a pawn in the center and opens the diagonal for the bishop on ${bishopSquare}. The knight stays on ${played.from}, so ${opponent} can’t take the bishop on ${capture.to} directly.${exchange}`};
}
function wingPawnCounterplay(assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
  if(facts.mate || facts.missedMate)return;
  const root=new Chess(facts.beforeFen),played=root.moves({verbose:true}).find(move=>move.lan===assessment.move);
  const [challenge,advance]=facts.steps;
  const best=assessment.best.lines[0];
  if(played?.piece!=='p' || played.captured || !/^[abgh]/.test(played.to) ||
     challenge?.piece!=='p' || challenge.captured || advance?.piece!=='p' || advance.captured ||
     advance.from!==played.to || !best.move || best.pv[0]!==best.move)return;
  const beforeChallenge=new Chess(challenge.beforeFen),afterChallenge=new Chess(challenge.afterFen);
  if(beforeChallenge.attackers(played.to,challenge.color).includes(challenge.from) ||
     !afterChallenge.attackers(played.to,challenge.color).includes(challenge.to))return;

  const better=root.move(best.move);
  if(better.piece!=='p' || better.captured || !/^[de][45]$/.test(better.to))return;
  const afterPlayed=new Chess(facts.afterFen);
  const afterAdvance=new Chess(advance.afterFen);
  const knight=root.board().flat().find(piece=>piece?.type==='n' && piece.color!==played.color &&
    /^[c-f][45]$/.test(piece.square) && root.attackers(piece.square,played.color).includes(better.to) &&
    !afterPlayed.attackers(piece.square,played.color).includes(played.to) &&
    afterAdvance.get(piece.square)?.type==='n');
  if(!knight)return;
  const capture=afterChallenge.moves({square:played.to,verbose:true}).find(move=>move.to===challenge.to && move.captured==='p');
  const recapture=capture && new Chess(capture.after).moves({verbose:true}).find(move=>
    move.to===challenge.to && move.piece==='r' && move.captured==='p' && move.from[0]===move.to[0]);
  const opponent=played.color==='w'?'Black':'White',owner=played.color==='w'?'White':'Black';
  const betterLabel=`${better.before.split(' ')[5]}${played.color==='w' ? '.':'...'}${better.san}`;
  const lead=`${played.san} gives ${opponent} a pawn challenge on the flank while the knight on ${knight.square} keeps its central post.`;
  const reply=`${challenge.label} attacks the pawn on ${played.to}. If ${owner} keeps it by playing ${advance.label}, that spends a second move on the same pawn while the knight stays on ${knight.square}.`;
  const central=`${betterLabel} immediately attacks the knight on ${knight.square}, giving ${owner} a way to contest the center.`;
  const exchange=recapture ? ` After ${challenge.label}, taking with ${capture.san} lets ${opponent} bring the rook out with ${recapture.san}.`:'';
  let response='';
  try {
    const next=best.pv[1] && root.move(best.pv[1]);
    if(next && next.piece==='n' && next.from===knight.square)response=`After ${betterLabel}, ${opponent} can move the knight away with ${next.san}.`;
  }catch{ /* A partial continuation supplies no further claim. */ }
  return {lead,hint:`${lead} Look for a pawn move that makes the advanced pawn move again.`,reply,
    summary:`${reply} ${central}`,
    details:`${response || central}${exchange}`,alternative:central};
}

function knightRestriction(assessment:MoveAssessment,facts:TacticEvidence):ErrorExplanation|undefined {
  if(facts.mate || facts.missedMate)return;
  const root=new Chess(facts.beforeFen),played=root.moves({verbose:true}).find(move=>move.lan===assessment.move);
  const [breakMove,answer,returnMove]=facts.steps;
  const best=assessment.best.lines[0];
  if(played?.piece!=='p' || played.captured ||
     breakMove?.piece!=='p' || breakMove.captured || !answer || answer.captured ||
     returnMove?.piece!=='n' || returnMove.captured || !best.move || best.pv[0]!==best.move)return;

  const alternative=new Chess(facts.beforeFen),better=alternative.move(best.move);
  if(better.piece!=='p' || better.captured)return;
  const after=new Chess(facts.afterFen);
  const knight=after.get(returnMove.from);
  if(knight?.type!=='n' || knight.color===played.color ||
     !/^[ah]/.test(returnMove.from) || !/^[c-f]/.test(returnMove.to))return;
  const restricted=after.moves({square:returnMove.from,verbose:true}).find(move=>
    after.attackers(move.to,played.color).includes(played.to) && !root.attackers(move.to,played.color).includes(played.from));
  if(!/^[c-f][45]$/.test(breakMove.to))return;
  const afterBreak=new Chess(breakMove.afterFen);
  const defended=after.board().flat().find(piece=>piece?.type==='p' && piece.color===played.color &&
    /^[de][45]$/.test(piece.square) && afterBreak.attackers(piece.square,breakMove.color).includes(breakMove.to) &&
    alternative.attackers(piece.square,played.color).includes(better.to));
  const advance=root.moves({square:played.from,verbose:true}).find(move=>!move.captured && move.to!==played.to &&
    alternative.attackers(move.to,played.color).includes(better.to) &&
    new Chess(move.after).attackers(returnMove.from,played.color).includes(move.to));
  if(!restricted || !defended || !advance)return;

  const opponent=played.color==='w'?'Black':'White';
  const lead=`${played.san} adds pawn control of ${restricted.to}, one of the jumps for the knight on ${returnMove.from}.`;
  const counterplay=`${opponent} can attack the pawn on ${defended.square} with ${breakMove.label}. After ${answer.label} in that line, ${returnMove.label} brings the knight back toward the center.`;
  const betterPlan=`${better.san} reinforces ${defended.square} and supports a later ${advance.san} to attack the knight on ${returnMove.from} directly.`;
  return {lead,hint:`${lead} Look for a way to support the center and threaten to drive the knight away.`,
    summary:`${lead} ${counterplay} ${betterPlan}`,details:counterplay,alternative:betterPlan};
}

// Share the same checked causes between chat and demonstrations.
export function errorExplanation(moves:readonly string[],assessment:MoveAssessment|undefined,human?:Color,checked?:TacticEvidence|null):ErrorExplanation|null {
  if(!errorGrade(moves,assessment))return null;
  const facts=checked===undefined?inspectTactic(assessment):checked;
  if(!facts || facts.beforeFen!==assessment!.beforeFen || facts.afterFen!==assessment!.afterFen || facts.mover!==assessment!.mover)return null;
  if(moves.length===11 && isAlienGambit(moves))return {lead:alienSacrifice,summary:alienSacrifice,preferSummary:true,
   hint:'Look at what White gains when the king has to take the knight, and whether that attack can be sustained.',
   details:'6.N5f3 keeps the knight. Compare how many developing checks White gets in the accepted gambit with how much material Black retains after the king gets to safety.'};
  const exposedKing=discoveredCheckExposure(assessment!,facts);
  if(exposedKing)return exposedKing;
  const before=moves.slice(0,-1),trade=captureQueenTrade(replay(before),assessment!.move);
  const attack=trade && checkedKingAttack(before,assessment!.best);
  if(trade && attack && facts.steps[0]?.lan===trade.reply.lan && facts.steps[1]?.lan===trade.recapture.lan) {
    const lead=`${trade.move.san} wins material in the exchange and lets the opponent trade queens. That takes away much of the attack on the king.`;
    return {lead,hint:`${lead} Look for a way to keep the attack going with check.`,summary:`${lead} After ${trade.reply.san} ${trade.recapture.san}, both queens are off the board. ${attack}`,
      details:`The ${pieceNames[trade.move.piece]} is pinned to the queen. Moving it opens the ${trade.move.from[0]}-file and lets the opposing queen capture with ${trade.reply.san}. The recapture ${trade.recapture.san} completes the queen trade.`};
  }
  const diagonal=openedBishopDiagonal(moves,assessment!,facts);
  if(diagonal)return diagonal;
  const tempo=wingMoveTempo(moves,assessment!,facts);
  if(tempo)return tempo;
  const counterplay=wingPawnCounterplay(assessment!,facts);
  if(counterplay)return counterplay;
  const restriction=knightRestriction(assessment!,facts);
  if(restriction)return restriction;
  const rookChase=rookPinChase(assessment!,facts);
  if(rookChase)return rookChase;
  const preferred=criticalMoment(moves,assessment,false,facts);
  if(!preferred?.lead && checked===undefined) {
    const positional=positionalComparison(assessment!);
    if(positional)return positional;
  }
  if(preferred?.details.length)return {lead:preferred.lead,hint:preferred.lead,summary:[preferred.lead,...preferred.details].join(' '),details:preferred.details.join(' ')};
  const lead=tacticLead(facts,human);
  if(lead)return {lead,hint:tacticHint(facts,human),summary:tacticSummary(facts,human),details:tacticExplanation(facts,human,{includeLine:false})};
  const moment=criticalMoment(moves,assessment,true,facts);
  if(!moment)return null;
  return {lead:moment.lead,hint:moment.lead,summary:[moment.lead,...moment.details].join(' '),details:moment.details.join(' ')};
}
