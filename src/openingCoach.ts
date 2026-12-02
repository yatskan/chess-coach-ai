import {openingNarrative} from './openingNarrative';
import {type Color,type Square} from 'chess.js';
import {replay} from './game';
import {bookMoves,openingAtPosition,type BookData} from './openings';
import {numberedLine,openingLesson} from './openingLessons';
import {candidateIdea} from './positionCoach';
import {analysisKey} from './analysis';
import {startLineStudy,retainStudyLines} from './lineStudy';
import type {Exploration} from './exploration';

export interface OpeningStudy {label:string;root:string[];prefix:string[];alternatives?:string[][];explanation:string}
export interface OpeningTopic {id:string;label:string;explanation:string[];study?:OpeningStudy}
export interface OpeningDiscussion {key:string;title:string;badge?:string;summary:string[];topics:OpeningTopic[]}
const key=(fen:string)=>fen.split(' ').slice(0,4).join(' ');
const side=(color:Color)=>color==='w' ? 'White':'Black';
const okelly=['e4','c5','Nf3','a6'];
const okellyPosition=key(replay(okelly).fen());
const okellyTitle="Sicilian Defense: O'Kelly Variation";
// Jan Boekelman, The Modernized O’Kelly Sicilian, theoretical overview.
// https://thinkerspublishing.com/wp-content/uploads/2022/11/OKELLY-SICILIAN.pdf#page=12
const okellyIdeas=[
  'Black plays an early ...a6 to cover b5. If White opens the center with 3.d4 cxd4 4.Nxd4, Black can aim for ...e5 to attack the knight on d4, with b5 controlled by the a-pawn.',
  'White can also play 3.c3 to prepare d4 with pawn support, or 3.c4 to gain space and control d5.'
];

function openingWords(text:string):string {
  return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/['’‘]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}

function mentionsOpeningTitle(words:string,title:string):boolean {
  return [title,...title.split(/[:,]/).slice(1)].some(name=>{
    const normalized=openingWords(name);
    const short=normalized.replace(/\s+(?:variation|system|defen[cs]e|line|opening)$/,'');
    return [normalized,short].some(part=>part && !/^(?:variation|system|defen[cs]e|line|opening)$/.test(part) && ` ${words} `.includes(` ${part} `));
  });
}

export function namedOpeningReply(moves:readonly string[],book:BookData|null,question:string):string|undefined {
  const words=openingWords(question);
  if(!/^(?:what (?:is|was|does)|whats|explain|tell me about|can you explain|could you explain|how does|is this)\b/.test(words))return;
  // Resolve only names actually reached on this board. A book edge can carry a later opening's name.
  const board=replay(moves);
  const atOkelly=key(board.fen())===okellyPosition;
  const title=atOkelly ? okellyTitle:book && openingAtPosition(board,book)?.name;
  if(!title || !mentionsOpeningTitle(words,title))return;
  if(atOkelly)return `The O’Kelly Variation of the Sicilian starts with ${numberedLine(okelly)}. ${okellyIdeas.join(' ')}`;
  const lesson=openingLesson(moves);
  const explanation=lesson?.name===title ? lesson.idea:'I have the recorded name and move order here. I don’t have a separate lesson on the plans for this variation yet.';
  return `This position is named ${title}. Your game reached it with ${numberedLine(moves)}. ${explanation}`;
}
function study(moves:readonly string[],prefix:string[],label:string,explanation:string,alternatives?:string[][]):OpeningStudy|undefined {
  if(!prefix.length)return;
  try {for(const path of [prefix,...alternatives ?? []])replay([...moves,...path]);return {root:[...moves],prefix,label,explanation,alternatives};}catch{return;}
}
export function openingDiscussion(moves:readonly string[],human:Color,book:BookData|null):OpeningDiscussion|null {
  if(moves.length<2 || moves.length>16)return null;
  const board=replay(moves);if(board.isGameOver() || board.isCheck())return null;
  const at=(square:Square,color:Color,type:string)=>board.get(square)?.color===color && board.get(square)?.type===type;
  const identity=book ? openingAtPosition(board,book):null,recorded=!!identity || !!book?.positions[key(board.fen())];
  const last=board.history({verbose:true}).at(-1),moveNote=last?.color===human ? candidateIdea(moves.slice(0,-1),last.lan):undefined;
  const ownBook=last && book ? bookMoves(board,book).get(moves.length-1):undefined;
  const badge=ownBook ? `Recorded opening move · ${last!.san}`:recorded ? 'Known opening position':'Opening context';
  const queenCenter=at('d4','w','p') && at('c4','w','p') && at('d5','b','p');
  const earlyKnight=at('f3','w','n') && at('f6','b','n');
  const earlyC5=at('c5','b','p'),e6=at('e6','b','p'),e7=at('e7','b','p');
  const make=(id:string,title:string,summary:string[],topics:OpeningTopic[],includeMove=true):OpeningDiscussion=>({key:`${id}:${key(board.fen())}`,title,badge,summary:[...(includeMove&&moveNote ? [moveNote]:[]),...summary],topics});
  if(key(board.fen())===okellyPosition)return make('okelly',okellyTitle,['Black’s early ...a6 covers b5.'],[{id:'plans',label:'Plans for both sides',explanation:okellyIdeas}],false);
  const goals=(white:string,black:string)=>human==='w' ? [`Your aim as White: ${white}`,`Black’s aim: ${black}`]:[`Your aim as Black: ${black}`,`White’s aim: ${white}`];
  const watch:OpeningTopic={id:'watch',label:'Tactical watchpoints',explanation:[
    'Black’s knight on f6 attacks e4. Before pushing a pawn there, check how it will be supported.',
    'The central pawns can change quickly: compare the recaptures on d4 and d5 before committing to an exchange. A developing move can gain time by attacking a queen or knight that recaptures.'
  ]};
  const c4Entry=board.history({verbose:true}).filter(move=>move.color==='b' && move.piece==='p' && move.to==='c4').at(-1);
  const openCatalan=at('c4','b','p') && c4Entry?.from==='d5';
  if(at('d4','w','p') && at('g3','w','p') && e6 && (at('d5','b','p') || openCatalan))return make('catalan',openCatalan ? 'Catalan · open center':'Catalan setup',[
    openCatalan ? 'Black has taken on c4. White is weighing development and pressure along the long diagonal against regaining that pawn.':'White has chosen g3 against Black’s ...d5/...e6 center, preparing Bg2 and long-term pressure along the diagonal as it opens.'
  ],[{id:'plans',label:'Plans for both sides',explanation:goals('complete the kingside fianchetto, castle and put pressure on the center. If Black takes on c4, weigh development against regaining that pawn immediately.','develop and challenge the center; decide whether holding the c4 pawn is worth the time and the opened diagonal.')},watch]);
  if(identity?.name.includes('Tarrasch'))return make('tarrasch',identity.name,[identity.name.includes('Semi-') ? 'Black is challenging the center with ...c5 while keeping a knight ready to recapture on d5. The choice of recapture shapes the next phase.':'Black challenges d4 with ...c5 after supporting d5 with ...e6. Active pieces can compensate for a potentially isolated d-pawn after exchanges.'
  ],[{id:'plans',label:'Plans for both sides',explanation:goals('develop actively, compare the central exchanges and watch which pawn structure they leave behind.','use active pieces and central counterplay; the recapture can matter as much as the exchange itself.')},{id:'names',label:'Tarrasch or Semi-Tarrasch?',explanation:['These related openings share ...e6 and ...c5. In many Semi-Tarrasch lines Black can recapture on d5 with a knight; a pawn recapture can lead to different structural targets.']}]);
  if(queenCenter && earlyKnight && (e6 || e7)) {
    if(e7 && earlyC5) return make('early-c5','Queen’s Gambit · early ...c5',[
      'Black’s ...c5 now attacks d4. The center is under tension on both sides: c4 attacks d5, while c5 attacks d4.',
      'This came through an early ...Nf6 move order. It is not yet the usual Tarrasch Defense: Black’s e-pawn is still on e7.'
    ],[
      {id:'center',label:'Understand the central tension',explanation:goals('decide whether to exchange on d5 or keep the tension while developing. Notice which piece Black would use to recapture.','challenge White’s center with ...c5 while completing development. The choice of recapture changes the structure and the activity of the pieces.'),study:study(moves,['cxd5','Nxd5'],'Compare central recaptures','Compare the positions after a knight or queen recapture on d5. The knight can become a target for a central pawn advance; a queen can become a target for development. These are examples of possible replies.',[['cxd5','Qxd5']])},
      {id:'names',label:'Is this a Tarrasch?',explanation:[
        'The standard Tarrasch begins with ...d5, ...e6 and ...c5. Here ...c5 was played before ...e6, so that name would be premature.',
        'With ...e6 and further development the position can transpose into a Tarrasch-family structure. With both knights already developed to f3/f6, ...c5 lines can also lead into the Semi-Tarrasch; the central recapture matters.'
      ]},watch
    ]);
    const isMarshall=e7;
    return make(isMarshall ? 'marshall':'qgd',isMarshall ? 'Queen’s Gambit Declined · Marshall move order':'Queen’s Gambit Declined',[
      isMarshall ? 'This is the Queen’s Gambit’s Marshall move order: ...Nf6 has come before ...e6.':'Black has supported d5 with ...e6. This is the usual Queen’s Gambit Declined center.',
      'White can develop centrally with Nc3, or aim for a Catalan with g3/Bg2 if Black plays ...e6.'
    ],[
      {id:'plans',label:'Plans for both sides',explanation:goals('keep pressure on d5, develop and decide how to arrange the bishops before resolving the central tension. Nf3 supports d4 and keeps the f1-bishop’s choice open.','support the center and develop safely. ...e6 consolidates d5; an early ...c5 challenges d4 immediately and changes what White must respond to.'),study:study(moves,isMarshall ? ['e6','Nc3']:['Nc3'],'Study central development','This possible setup chooses ...e6 and Nc3, keeping pressure on the center while developing. Compare how Black then arranges the pieces and challenges d4.')},
      {id:'catalan',label:'A Catalan setup',explanation:[
        isMarshall ? 'If Black next plays ...e6, g3 prepares Bg2 and reaches a Catalan setup. This is a possible transition, not the name of the position before ...e6.':'White can choose g3 and Bg2 for the Catalan: a long-term plan to pressure the center and queenside as the diagonal opens.',
        'White aims to complete development and castle. Black may keep the d5 pawn in place or capture on c4; those choices lead to different kinds of play.'
      ],study:study(moves,isMarshall ? ['e6','g3']:['g3'],'Study this Catalan setup','This example chooses a Catalan setup. White has prepared Bg2; watch how Black treats the central tension, then how White develops. Other replies are possible.')},watch
    ]);
  }
  const lesson=openingLesson(moves);if(!lesson || !recorded)return null;
  const anchorKey=key(replay(lesson.anchor).fen());
  let anchor=-1;
  for(let count=lesson.anchor.length;count<=moves.length;count++)if(key(replay(moves.slice(0,count)).fen())===anchorKey)anchor=count;
  const example=anchor>=0 ? study(moves.slice(0,anchor),lesson.line.slice(lesson.anchor.length),'Study a typical setup',`A typical ${lesson.name} example, starting from its opening position. ${lesson.idea}`):undefined;
  return make(`family-${lesson.name}`,identity?.name ?? lesson.name,openingNarrative(moves,human),[
    {id:'plans',label:'Opening plans and ideas',explanation:[lesson.idea],study:example}
  ],false);
}
export function openingTopicReply(discussion:OpeningDiscussion,question:string):string|undefined {
  const q=question.toLowerCase();
  const id=/catalan|fianchetto/.test(q) ? 'catalan':/tarrasch|opening name|what opening/.test(q) ? 'names':/trap|watch|pitfall/.test(q) ? 'watch':/central|tension|recaptur|\bc5\b/.test(q) ? 'center':/plans?|ideas?|opening|theory|why|right|good|work|purpose|\bwant\b/.test(q) ? 'plans':undefined;
  if(!id)return;
  const topic=discussion.topics.find(item=>item.id===id) ?? (id==='plans' ? discussion.topics.find(item=>item.id==='center'):undefined);
  return topic ? `${discussion.title}. ${topic.explanation.join(' ')}`:`${discussion.title}. ${discussion.summary.join(' ')}`;
}
export function beginOpeningStudy(state:Exploration,topic:OpeningTopic):Exploration {
  const example=topic.study;if(!example?.prefix.length)return state;
  try {
    const base={...state,moves:[...example.root],cursor:example.root.length,lineStudy:undefined,variations:undefined,activeVariation:undefined,savedLines:retainStudyLines(state)};
    const board=replay(example.root),move=board.move(example.prefix[0]),choice={key:analysisKey(example.root),fen:move.before,move:move.lan,san:move.san,score:''};
    const started=startLineStudy(base,[choice],choice.move);if(!started.lineStudy)return state;
    const lines=[example.prefix,...example.alternatives ?? []].map((prefix,index)=>{const moves=[...example.root,...prefix];replay(moves);return {id:index===0 ? started.activeVariation!:crypto.randomUUID(),label:index===0 ? topic.label:`Compare ${prefix.at(-1)}`,role:'variation' as const,start:example.root.length,moves,check:{state:'checking' as const,known:moves.length,target:moves.length+4}};});
    const selected=lines[0];
    return {...started,studyReturn:state.studyReturn ?? state,moves:selected.moves,cursor:selected.moves.length,variations:lines,lineStudy:{...started.lineStudy,kind:'opening',returnPath:state.moves.slice(0,state.cursor),topic:{title:topic.label,explanation:example.explanation,entryPly:selected.moves.length}},verificationId:crypto.randomUUID()};
  }catch{return state;}
}

export function usesOpeningDiscussion(discussion:OpeningDiscussion,question:string):boolean {
  return (/^(?:marshall|early-c5|qgd|catalan|tarrasch):/.test(discussion.key) || /\b(?:plans?|strategy)\b/i.test(question)) && !!openingTopicReply(discussion,question);
}

export function openingPositionQuestion(discussion:OpeningDiscussion,question:string):boolean {
  const explicit=/\b\d+(?:\.{1,3}|…)\s*[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|\b(?:my|opponent|computer|white|black)(?:[’']s)? (?:last )?move\b/i;
  // A named played piece move keeps its own historical target. Plain plan/name questions use this board.
  return usesOpeningDiscussion(discussion,question) && !explicit.test(question);
}
