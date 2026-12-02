import type {PieceSymbol,Square} from 'chess.js';

// Current-board planning questions must not inherit an older move discussion.
export function asksForPlan(question:string):boolean {
  const text=question.replace(/[’]/g,"'");
  const current=/\b(?:here|now|at this (?:point|stage)|this position|on the board)\b/i.test(text);
  if(!current && /\b(?:opening|gambit|variation|defen[cs]e|histor(?:y|ical)|earlier|previous|was|were|played)\b/i.test(text))return false;
  return /\b(?:plans?|strateg(?:y|ies)|aims?|priorities)\b/i.test(text) && /\b(?:what|how|which|help|explain|suggest|give|tell|should|can|our|my|white|black)\b/i.test(text);
}
export function asksAboutCurrentPosition(question:string):boolean {
  return asksForPlan(question) || /\b(?:at this point|at this stage|right now|from here|in this position|on the board)\b/i.test(question) ||
    /\b(?:what|how|which)\b.*\b(?:improve|coordinate|continue|proceed|focus on)\b/i.test(question);
}
export function refersToPreviousAnswer(question:string):boolean {
  if(/\b(?:still (?:don['’]t|do not) (?:get|understand) (?:it|this|that)|(?:i['’]m|i am) still confused)\b/i.test(question))return true;
  return /\b(?:that move|that idea|your (?:answer|comment|explanation)|you said|tell me more|(?:explain|clarify) (?:that|it)|how so|what do you mean|how does that work|why does that help|what (?:makes|does) the alternative|walk me through that|put that in plain english|(?:take|capture|defend|attack|move|play|stop|prevent|support|trade) (?:it|there))\b/i.test(question) || /^\s*(?:(?:but|and|so|then)[, ]+)?(?:why|explain|another hint|more detail|a hint)\b/i.test(question);
}

export function supportedSquare(question:string):Square|undefined {
  const text=question.toLowerCase().replace(/[*_`]/g,'').replace(/’/g,"'");
  if(/\b(?:why|played|blunder|best move)\b/.test(text))return;
  const statement=/\b([a-h][1-8]) (?:is (?:already )?supported|has (?:enough |any )?support)\b/.exec(text);
  const inquiry=/\b(?:what|which (?:other )?(?:pieces?|pawns?)|who|(?:cannot|can't|don't) see)\b[^.!?]*?\bsupports? (?:the pawn on )?([a-h][1-8])\b/.exec(text);
  return (statement?.[1] ?? inquiry?.[1]) as Square|undefined;
}

const defenderTypes={pawn:'p',knight:'n',bishop:'b',rook:'r',queen:'q',king:'k'} as const;
export function defenseWithPiece(question:string):{square:Square;piece:PieceSymbol}|undefined {
  const text=question.toLowerCase().replace(/[*_`]/g,'');
  const target='(?:(?:the |my |our )?(?:pawn (?:on )?)?([a-h][1-8])(?: pawn)?)';
  const defender='(?:(?:my|our|your|the|a) )?(pawn|knight|bishop|rook|queen|king)';
  const action='(?:defend|protect|support|guard)';
  const direct=new RegExp(`\\b${action} ${target} with ${defender}\\b`).exec(text);
  const reversed=new RegExp(`\\buse ${defender} to ${action} ${target}\\b`).exec(text);
  const square=direct?.[1] ?? reversed?.[2];
  const piece=direct?.[2] ?? reversed?.[1];
  if(square && piece)return {square:square as Square,piece:defenderTypes[piece as keyof typeof defenderTypes]};
}

export function asksAboutSquare(question:string):boolean {
  return !!(supportedSquare(question) || defenseWithPiece(question)) || /\b(?:what(?:'s|’s| is) on|what|which (?:pieces?|pawns?))\b[^.!?]{0,35}\b[a-h][1-8]\b/i.test(question) &&
    /\b(?:on|guards?|controls?|defends?|defending|attacks?|attacking|protects?)\b/i.test(question) &&
    !/\b(?:played|was|why|blunder|best move)\b/i.test(question);
}
