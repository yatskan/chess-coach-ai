import {replay} from './game';
import {openingLesson,numberedLine} from './openingLessons';
import {openingJourney,positionStory} from './positionStory';
import {openingAtPosition,type BookData} from './openings';
import {candidateIdea} from './positionCoach';
import type {Exploration} from './exploration';
import type {OpeningTopic} from './openingCoach';
import type {MoveAssessment} from './analysis';
import type {OpeningExamples,OpeningExample} from './openingExamples';
import {openingRouteSpecs} from './openingRouteSpecs';
import {variationPlan,type OpeningPlan} from './openingCurriculum';
import {openingHistories} from './openingHistory';
import {selectedOpeningStory} from './openingStories';
import {openingMoveNote} from './openingMoveNotes';
import {moveErrorMoment,moveErrorText} from './moveExplanation';
import type {OpeningGameStudy} from './openingGameStudy';
import {recordedPositionNote} from './recordedGameNotes';
import {englishHistory,englishModelGameNote,englishPlans,englishReadingGame,englishRecordedNotes,englishReferenceLines,isEnglishAttack} from './najdorfEnglish';
import {isThreeKnightsQgd,threeKnightsFollowUp,threeKnightsGames,threeKnightsHistory,threeKnightsPlans,threeKnightsRecordedNotes,threeKnightsRoutes} from './qgdThreeKnights';
import {isAcceleratedMaroczy,maroczyName,maroczyPlans,maroczyHistory,maroczyGames,maroczyRecordedNotes,maroczyReferenceLines,maroczyFollowUp,maroczyGeneralFollowUp} from './maroczyBind';
import {alienCourseData,isAlienGambit} from './alienGambit';
import {withKanLesson} from './sicilianKan';

export interface OpeningRoute {id:string;name:string;moves:string[];idea:string;modelIdea?:string;recorded?:boolean;entryPly?:number;notes?:Record<number,string>;plan?:OpeningPlan;examples?:OpeningExample[];reference?:{gameId:string;source:string;players:string}}
export interface OpeningCourse {name:string;intro:string;history?:{text:string;url:string};routes:OpeningRoute[];
 plans?:OpeningPlan;historyTitle?:string;deeper?:string;variation?:string;generatedFor?:string;modelPlans?:OpeningPlan;
 modelGames?:{game:OpeningExample;note:string}[]; readingGames?:{title:string;note:string;url:string}[]}
const normalize=(name:string)=>name.replaceAll('’',"'").toLowerCase();
const scandiNotes:Record<number,string>={
 1:'e4 claims central space and opens diagonals for the queen and king’s bishop. Black now chooses how to challenge that center.',
 2:'...d5 immediately attacks the pawn on e4. The central exchange will make Black choose between recovering the pawn quickly and developing first.',
 3:'exd5 removes Black’s central pawn. Now watch which piece Black uses to recover it, and whether that piece can become a target.',
 4:'...Qxd5 restores material equality, but brings the queen out early. White can develop a piece with an attack on it.',
 5:'Nc3 develops the knight and attacks the queen at the same time. That forces Black to spend another move on the queen while White gains development.',
 6:'...Qa5 takes the queen away from the knight’s attack. White can build a center and finish development while keeping an eye on the queen’s diagonal.',
 7:'d4 gives White a central foothold and opens the c1 bishop’s diagonal. White is using the time gained against the queen to build a useful position.',
 8:'...Nf6 develops a knight and controls e4 and d5. Black is bringing another piece into the central struggle.',
 9:'Nf3 supports d4 and controls e5. White develops without committing the f1 bishop yet.',
 10:'...Bf5 develops the c8 bishop before ...e6 could close its diagonal. Black aims for active pieces alongside a solid central structure.'
};
export function openingCourse(moves:readonly string[],book:BookData|null,topic?:OpeningTopic,examples?:OpeningExamples|null):OpeningCourse|null {
  const lesson=openingLesson(moves),journey=openingJourney(moves,book),name=lesson?.name ?? journey?.family;
  if(!name)return null;
  const routes:OpeningRoute[]=[];
  if(lesson)routes.push({id:'main',name:'Main setup',moves:[...lesson.line],idea:lesson.idea});
  if(name==='Scandinavian Defense') {
    routes[0]={...routes[0],name:'Queen recapture · Classical Variation',moves:['e4','d5','exd5','Qxd5','Nc3','Qa5','d4','Nf6','Nf3','Bf5'],notes:{...scandiNotes,7:'d4 builds a center and opens the c1 bishop’s diagonal. It also clears d2: the c3 knight now screens the king on e1 from the queen on a5. Finishing development and castling will matter.'}};
    routes.push({id:'modern',name:'Knight development · ...Nf6',moves:['e4','d5','exd5','Nf6','d4','Nxd5','Nf3','g6'],idea:'Black develops a knight before recovering the pawn. White can use the time to build a center; a later ...Nxd5 means the knight has moved twice.',notes:{1:scandiNotes[1],2:scandiNotes[2],3:scandiNotes[3],4:'...Nf6 develops first and prepares a knight recapture on d5. The tradeoff is that recovering the pawn will take a second knight move.',5:'d4 claims space and opens the c1 bishop’s diagonal instead of trying to hold the extra pawn at all costs.',6:'...Nxd5 restores the pawn count. Compare this active knight with the exposed queen in the other route.',7:'Nf3 develops and supports the pawn on d4 while controlling e5. White can then bring out a bishop and castle.',8:'...g6 prepares ...Bg7, arranging the f8 bishop on the long diagonal to contest the center.'}});
    routes.push({id:'gambit',name:'Blackburne-Kloosterboer Gambit',moves:['e4','d5','exd5','c6','dxc6','Nxc6','Nf3','e5'],idea:'Black offers a pawn to gain development. White accepts the material, then needs to complete development safely; Black needs activity to justify the sacrifice.',notes:{1:scandiNotes[1],2:scandiNotes[2],3:scandiNotes[3],4:'...c6 offers another pawn instead of immediately recovering d5. The idea is to develop with ...Nxc6 if White captures.',5:'dxc6 accepts the offer. Black can now recover this advanced pawn while bringing the b8 knight into the game.',6:'...Nxc6 recovers the advanced pawn and develops a piece. Black remains a pawn down, so active pieces and central play matter.',8:'...e5 takes space and opens the f8 bishop’s diagonal. White must balance the extra material against Black’s activity.'}});
    routes.push({id:'qd6',name:'Queen recapture · ...Qd6',moves:['e4','d5','exd5','Qxd5','Nc3','Qd6','d4','c6'],idea:'The queen stays nearer the center. White can develop and build space, while Black prepares a solid pawn structure.',notes:{1:scandiNotes[1],2:scandiNotes[2],3:scandiNotes[3],4:scandiNotes[4],5:scandiNotes[5],6:'...Qd6 steps out of the knight’s attack and keeps the queen near the center. White should develop while watching for further queen attacks.',7:scandiNotes[7],8:'...c6 supports the central d5 square and gives Black a pawn structure to develop behind.'}});
    routes.push({id:'qd8',name:'Queen recapture · ...Qd8',moves:['e4','d5','exd5','Qxd5','Nc3','Qd8','d4','Nf6','Nf3','Bg4'],idea:'The queen returns to safety. White has gained a developing move and can build space; Black aims to develop the pieces without exposing the queen again.',notes:{1:scandiNotes[1],2:scandiNotes[2],3:scandiNotes[3],4:scandiNotes[4],5:scandiNotes[5],6:'...Qd8 returns the queen home. White has developed the c3 knight while Black spent two queen moves recovering the pawn and retreating.',7:scandiNotes[7],8:scandiNotes[8],9:scandiNotes[9],10:'...Bg4 pins the f3 knight to the queen on d1. It is a relative pin: the knight can legally move, but White must consider what happens to the queen.'}});
  } else {
    const specs=openingRouteSpecs.filter(spec=>spec.family===name);
    if(specs.length)routes.splice(0,routes.length,...specs.map(spec=>({id:spec.id,name:spec.name,moves:[...spec.moves],idea:variationPlan(name,spec.id).white})));
  }
  for(const route of routes){
    route.plan=variationPlan(name,route.id);
    const reference=examples?.routes.find(item=>item.family===name && item.id===route.id),game=reference && examples?.games.find(item=>item.id===reference.gameId);
    if(reference && game){
      const previous=[...route.moves];
      route.moves=[...reference.line];
      route.notes=Object.fromEntries(Object.entries(route.notes ?? {}).filter(([ply])=>previous.slice(0,Number(ply)).join(' ')===route.moves.slice(0,Number(ply)).join(' ')));
      route.examples=[game];route.reference={gameId:game.id,source:game.source,players:`${game.white} – ${game.black}`};
      route.name=reference.name;
    }
  }

  if(topic?.study)routes.unshift({id:'chosen-topic',name:topic.label,moves:[...topic.study.root,...topic.study.prefix],idea:topic.study.explanation});
  if(!routes.length && book && journey) {
    const index=book.names.findIndex(([,label])=>label===journey.name),path=book.paths?.[index];
    if(path)routes.push({id:'reference',name:journey.name,moves:replay(path).history(),idea:'Follow the central challenges and how each side develops. Compare this reference route with the game’s actual choices.'});
  }
  if(!routes.length)return null;
  const actual=[...moves.slice(0,Math.min(24,moves.length))];
  if(actual.length>1 && !routes.some(route=>route.moves.join(' ')===actual.join(' ')))routes.push({id:'game',name:'Your game’s route',moves:actual,idea:'Follow the moves that actually led to the selected position, and compare their turning points with the usual routes.'});
  for(const route of routes)replay(route.moves);
  return withKanLesson({name,variation:journey?.name,intro:lesson?.idea ?? `Let’s build the ${name} from the starting position and look at the choices that define it.`,history:openingHistories[name],routes},moves);
}

export function recordedOpeningCourse(study:OpeningGameStudy,book:BookData|null,examples?:OpeningExamples|null):OpeningCourse {
  const moves=study.game.moves.slice(0,24);
  const name=study.route.name==='Opening unknown' ? openingJourney(moves,book)?.name ?? 'Recorded opening':study.route.name;
  if(isAlienGambit(moves)){
    const {notes,routes,...course}=alienCourseData(moves);
    const idea='White gives up a knight to bring Black’s king into the open. The lesson follows the attack and compares it with keeping the piece.';
    return {...course,intro:idea,routes:[{id:'recorded-opening',name:'Recorded move order',moves,idea,recorded:true,notes},...routes]};
  }
  if(isAcceleratedMaroczy(moves)){
    const idea='White’s c4- and e4-pawns both control d5. The game turns on whether White can turn that extra space into pressure before Black frees the position.';
    const notes=maroczyRecordedNotes(study.game.moves),recordedMoves=study.game.moves.slice(0,Math.max(24,...Object.keys(notes).map(Number)));
    const recorded={id:'recorded-opening',name:'Recorded move order',moves:recordedMoves,idea,recorded:true,notes};
    return {name:maroczyName,intro:idea,plans:maroczyPlans,history:maroczyHistory,historyTitle:'History of the Maróczy Bind',
      deeper:notes[31] && recordedMoves[30]==='c5' ? maroczyFollowUp:maroczyGeneralFollowUp,
      routes:[recorded,...maroczyReferenceLines()],readingGames:maroczyGames};
  }
  if(isEnglishAttack(moves)){
    const idea=[englishPlans.white,englishPlans.black,englishPlans.watch].join('\n\n');
    const game=examples?.games.find(item=>item.id==='BTVJpaP6');
    const recorded={id:'recorded-opening',name:'Recorded move order',moves,idea,recorded:true,notes:englishRecordedNotes(moves),examples:game ? [game]:undefined};
    return {name:'Sicilian Defense: Najdorf Variation, English Attack',intro:idea,history:englishHistory,historyTitle:'History of the English Attack',
      routes:[recorded,...englishReferenceLines()],modelGames:game ? [{game,note:englishModelGameNote}]:[],readingGames:[englishReadingGame]};
  }
  if(isThreeKnightsQgd(moves) && (normalize(name)==="queen's gambit declined: three knights variation" || moves[7]==='Bd6')){
    const idea='Both White knights are developed, and Black must decide how to meet the pressure on d5. The choice of bishop square or pawn break changes the rest of the opening.';
    const recorded={id:'recorded-opening',name:'Recorded move order',moves,idea,recorded:true,notes:threeKnightsRecordedNotes(moves)};
    return {name:"Queen's Gambit Declined: Three Knights Variation",intro:idea,plans:threeKnightsPlans,
      history:threeKnightsHistory,historyTitle:'History of the Three Knights setup',deeper:threeKnightsFollowUp,
      routes:[recorded,...threeKnightsRoutes()],readingGames:threeKnightsGames};
  }
  const family=openingCourse(moves,book,undefined,examples);
  const idea=study.openingNotes?.join('\n\n') ?? '';
  const recorded={id:'recorded-opening',name,moves,idea,recorded:true};
  const references=[...recordedBookRoutes(moves,name,book),...(family?.routes.filter(route=>route.id!=='game' && route.moves.join(' ')!==moves.join(' ')) ?? [])];
  return withKanLesson({name,intro:idea,history:family?.history,historyTitle:family?.history ? `History of the ${family.name}`:undefined,routes:[recorded,...references]},moves);
}

function recordedBookRoutes(moves:readonly string[],name:string,book:BookData|null):OpeningRoute[] {
  if(!book)return [];
  const game=replay(moves).history({verbose:true});
  const positionKey=(fen:string)=>fen.split(' ').slice(0,4).join(' ');
  const named=game.findIndex(move=>normalize(book.names[book.targets?.[positionKey(move.after)] ?? -1]?.[1] ?? '')===normalize(name));
  if(named===-1)return [];
  const routes:OpeningRoute[]=[];
  // Compare book replies from the position that named the variation and its next few decisions.
  for(let ply=named+1;ply<=Math.min(game.length,named+5) && routes.length<3;ply++){
    const prefix=moves.slice(0,ply),board=replay(prefix),fen=positionKey(board.fen());
    for(const [uci,index] of Object.entries(book.positions[fen] ?? {})){
      if(game[ply]?.lan===uci)continue;
      const first=board.moves({verbose:true}).find(move=>move.lan===uci);
      if(!first || !book.names[index])continue;
      const label=`${Math.floor(ply/2)+1}${ply%2?'...':'.'}${first.san}`;
      const line=[...prefix,first.san];
      const source=book.paths?.[index];
      if(source){
        const start=replay([]);
        try {
          for(const [offset,move] of source.entries()){
            if(move===uci && positionKey(start.fen())===fen){
              const continuation=replay(prefix);
              const checked=source.slice(offset,offset+12).map(san=>continuation.move(san).san);
              line.splice(prefix.length,1,...checked);
              break;
            }
            start.move(move);
          }
        }catch { /* Retain the recorded legal choice if a book path cannot be replayed from this game. */ }
      }
      routes.push({id:`book-${ply}-${uci}`,name:`${label} · Opening book`,entryPly:ply+1,moves:line,
        idea:candidateIdea(prefix,uci) ?? `${label} is an alternative in the Lichess opening book.`});
      if(routes.length===3)break;
    }
  }
  return routes;
}

export function startOpeningStudy(state:Exploration,course:OpeningCourse,routeId=course.routes[0].id,ply?:number):Exploration {
  const route=course.routes.find(item=>item.id===routeId);if(!route)return state;
  ply ??=route.entryPly ?? 0;
  const limit=Math.max(10,ply,route.entryPly===undefined ? 0:route.entryPly+4);
  const variations=course.routes.map(item=>({id:item.id,label:item.name,moves:item.moves.slice(0,Math.max(10,item.id===routeId ? limit:10)),start:0,role:'variation' as const,check:{state:'ready' as const,known:item.moves.length,target:item.moves.length}}));
  return {...state,openingGame:undefined,editable:true,studyReturn:state.openingGame ? state:state.studyReturn ?? state,lineStudy:{id:crypto.randomUUID(),kind:'opening',course,openingLimit:limit,root:[],learner:state.learner ?? state.perspective ?? 'w'},moves:route.moves.slice(0,limit),cursor:Math.max(0,Math.min(ply,Math.min(limit,route.moves.length))),variations,activeVariation:route.id,attempt:undefined,guideActive:false,verificationId:undefined,revision:state.revision+1};
}
export function openingStep(state:Exploration,book:BookData|null,assessments:ReadonlyMap<string,MoveAssessment>) {
  const course=state.lineStudy?.course,route=course?.routes.find(item=>item.id===state.activeVariation);
  if(!course || !route)return null;
  const path=route.moves.slice(0,state.cursor),board=replay(path),last=board.history({verbose:true}).at(-1),named=book ? openingAtPosition(board,book):null;
  let text=state.cursor===0 ? route.id==='main'?course.intro:route.idea
    : route.notes?.[state.cursor] ?? (route.recorded ? recordedPositionNote(path) ?? '':openingMoveNote(path,route,assessments));
  const lesson=openingLesson(path);
  if(!route.notes?.[state.cursor] && lesson && state.cursor===lesson.anchor.length && replay(lesson.anchor).fen().split(' ').slice(0,4).join(' ')===board.fen().split(' ').slice(0,4).join(' '))text=lesson.idea;
  if(route.id==='game') {
    const story=positionStory(route.moves,state.learner ?? 'w',book,assessments);
    if(story?.turningPoint && story.turningPoint.startsWith(`${Math.ceil(state.cursor/2)}${state.cursor%2 ? '.':'...'}${last?.san}`))text=story.turningPoint;
  }
  const error=moveErrorText(path,assessments,route.examples);
  if(error && !route.notes?.[state.cursor])text=error;
  else if(error){
    const moment=moveErrorMoment(path,assessments,route.examples);
    if(moment)text=[text,moment.lead,...moment.details].join('\n\n');
  }
  return {name:named?.name ?? course.name,text:text ?? route.idea,routeIdea:route.idea,label:state.cursor ? numberedLine(path).split(' ').slice(-1)[0]:'Before the first move',history:state.cursor===0 ? selectedOpeningStory(course,route):undefined};
}

export function openingOverviewReply(course:OpeningCourse,route:OpeningRoute,question:string,previousAnswer?:string):string|undefined {
  const imported=course.routes[0].recorded;
  const known=course.routes.filter(item=>!item.recorded && item.id!=='game' && item.id!=='chosen-topic');
  const coached=known.filter(item=>item.modelIdea || item.id.startsWith('illustration-'));
  const references=coached.length ? coached:known;
  if(/\b(?:history|historical|origin|invent\w*|named|name come from)\b|\b(?:who|when)\b.*\b(?:first|popular\w*|developed)\b/i.test(question)){
    const history=imported ? course.history?.text:selectedOpeningStory(course,route)?.text;
    return history ?? `I don’t have a reviewed historical note for ${route.name} yet.`;
  }
  if(/\b(?:main lines|variations|setups|systems|theory lines)\b/i.test(question)){
    return references.map(item=>`${item.name}. ${item.modelIdea ?? item.idea}`).join('\n\n') || 'I have the moves from the recorded game. I don’t have a reviewed comparison line for this opening yet.';
  }
  if(openingGamesQuestion(question)){
    return [
      ...(course.modelGames ?? []).map(({game,note})=>`${game.white} – ${game.black}, ${game.date.slice(0,4)}. ${note}`),
      ...(course.readingGames ?? []).map(game=>`${game.title}. ${game.note}`),
      ...(!course.modelGames?.length && !course.readingGames?.length ? references.flatMap(item=>item.examples?.slice(0,1).map(game=>`${game.white} – ${game.black}, ${game.date.slice(0,4)}. Follow the ${item.name} reference route to study the game.`) ?? []):[]),
    ].join('\n\n') || 'I don’t have a matched model game for this opening yet.';
  }
  if(imported && openingDepthQuestion(question)){
    const topics=[course.deeper,...references.map(item=>`${item.name}. ${item.modelIdea ?? item.idea}`),course.modelPlans?.watch,course.history?.text];
    return topics.find(topic=>topic && !previousAnswer?.includes(topic)) ?? 'What would you like to dig into first, White’s plan, Black’s replies, or a particular move in the recorded line?';
  }
}

export function openingReply(state:Exploration,book:BookData|null,assessments:ReadonlyMap<string,MoveAssessment>,question:string,previousAnswer?:string):string {
  const course=state.lineStudy!.course!,route=course.routes.find(item=>item.id===state.activeVariation)!;
  const overview=openingOverviewReply(course,route,question,previousAnswer);
  if(overview)return overview;
  const numbered=/\b(\d+)(\.{1,3}|…)\s*([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?)/.exec(question);
  const mentioned=/\b([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])/.exec(question)?.[1];
  const exact=numbered ? (Number(numbered[1])-1)*2+(numbered[2]==='.' ? 1:2):undefined;
  const ply=exact && route.moves[exact-1]===numbered![3] ? exact:mentioned ? route.moves.findIndex(san=>san===mentioned)+1:state.cursor;
  const error=moveErrorText(route.moves.slice(0,Math.max(0,ply)),assessments,route.examples);
  if(error && (!route.notes?.[ply] || moveErrorMoment(route.moves.slice(0,Math.max(0,ply)),assessments,route.examples)) &&
     (numbered||mentioned||/\b(?:this|that|last|why|wrong|bad|good|mistake|blunder|inaccur|explain)\w*/i.test(question)))return error;
  if(!numbered && !mentioned && /\b(?:plans?|ideas?|strategy|watch)\b/i.test(question)){
    if(route.modelIdea && !route.recorded && route.id!=='main')return route.modelIdea;
    const plans=course.plans ?? course.modelPlans;
    if(plans)return `White’s plan. ${plans.white}\n\nBlack’s plan. ${plans.black}\n\n${plans.watch}`;
  }
  if(route.recorded && /\b(?:plans?|ideas?|opening|watch)\b/i.test(question) && !numbered && !mentioned){
    if(course.plans)return `White’s plan. ${course.plans.white}\n\nBlack’s plan. ${course.plans.black}\n\n${course.plans.watch}`;
    return route.idea || `I don’t have a reviewed plan for ${course.name} yet. Ask about a specific move in the recorded game.`;
  }
  if(/\b(?:plan|ideas?|gambit|good|bad|risk|watch)\b/i.test(question) && !numbered && !mentioned && route.plan)return `White’s plan: ${route.plan.white} Black’s plan: ${route.plan.black} Watch for: ${route.plan.watch}`;
  const step=openingStep({...state,cursor:Math.max(0,ply)},book,assessments);
  if(route.recorded && !step?.text)return 'I don’t have a concrete explanation for that move yet. The opening ideas describe the plans for both sides.';
  return `${ply ? `${Math.ceil(ply/2)}${ply%2 ? '.':'...'}${route.moves[ply-1]}. `:''}${step?.text ?? course.intro}`;
}

export function openingGamesQuestion(question:string):boolean {
 return /\b(?:model|notable|famous|example|noticeable) games?\b|\bgames? to (?:study|review)\b/i.test(question);
}

export function openingDepthQuestion(question:string):boolean {
 return /\b(?:learn|know|tell me|say|explain|go into|give me)\b.*\b(?:more|deeper|detail)\b|^\s*(?:more|go on)\b/i.test(question) &&
  !/\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|\d+\s*(?:\.|…))|\b(?:plans?|history|historical|origin|variations|main lines|moves?|this position)\b/i.test(question) &&
  !openingGamesQuestion(question);
}

export function wantsMoreOpeningMoves(question:string):boolean {return /\b(?:show|see|give|add|display|include|explore)\b.*\b(?:more|further|next|another|10|ten|20|twenty)\b.*\b(?:moves?|line|variation|continuation)\b|\b(?:continue|extend)(?:\s+(?:this|the))?\s*(?:line|variation)?[?!.]*$/i.test(question);}

export function extendOpeningStudy(state:Exploration):Exploration {
 const course=state.lineStudy?.course,route=course?.routes.find(item=>item.id===state.activeVariation);if(!course||!route)return state;
 const limit=Math.min(route.moves.length,(state.lineStudy!.openingLimit??10)<20 ? 20:(state.lineStudy!.openingLimit??10)+20);
 return {...state,lineStudy:{...state.lineStudy!,openingLimit:limit},moves:route.moves.slice(0,limit),variations:state.variations?.map(line=>line.id===route.id?{...line,moves:route.moves.slice(0,limit)}:line),revision:state.revision+1};
}
