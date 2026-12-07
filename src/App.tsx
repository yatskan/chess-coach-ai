import {recordedCandidateLines,recordedPositionContext,recordedPositionNote} from './recordedGameNotes';
import {moveErrorMoment,recordedErrorLines,recordedErrorReply} from './moveExplanation';
import {asksForPlan,refersToPreviousAnswer} from './positionIntent';
import {guideInquiry} from './guideInquiry';
import {positionInquiry} from './positionInquiry';
import {LocalCoachAnswer} from './LocalCoachAnswer';
import {coachFocus,coachTopic,localCoachEvidence} from './localCoachEvidence';
import type {CoachTopic,CoachTurn} from './localCoachProtocol';
import {continuedReasonQuestion} from './questionContinuation';
import {DemonstrationButton} from './DemonstrationButton';
import {questionPosition,questionsByPosition,groupCoachingMoves} from './coachFeed';
import {OpeningMenuButton} from './OpeningMenuButton';
import {coachPositionContext} from './coachPositionContext';
import {CoachMovePair} from './CoachMovePair';
import {OpponentOpportunityHint} from './OpponentOpportunityHint';
import {opponentOpportunity,opponentOpportunityResponse} from './opponentOpportunity';
import {coachReviewSettled,gameMoveCoaching,type TimelineComment} from './coachMoveRound';
import {CoachModeControl} from './CoachModeControl';
import {PieceStylePicker} from './PieceStylePicker';
import {BoardThemePicker} from './BoardThemePicker';
import {isBoardTheme,type BoardTheme} from './boardThemes';
import {workspaceTabKeys} from './workspaceKeys';
import {OpeningMark} from './OpeningMark';
import {WorkspaceDivider} from './WorkspaceDivider';
import {BoardNavigation} from './BoardNavigation';
import {EvaluationHistory} from './EvaluationHistory';
import type {CSSProperties} from 'react';
import {resolveRecordedLine,recordedPaths,guideSimilarReplyNote,type RecordedLine} from './recordedLine';
import {RecordedLineCoach} from './RecordedLineCoach';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type Color, type Square } from 'chess.js';
import { Board } from './Board';
import { Piece, PieceStyleContext, isPieceStyle,type PieceStyle } from './Piece';
import { MoveHistory } from './MoveHistory';
import { GameSetup } from './GameSetup';
import { CoachComposer } from './CoachComposer';
import { CoachText } from './CoachText';
import {changeLearning,learningFor,learningRequest,type PositionLearning,type LearningAction} from './positionLearning';
import {activeAttempt,type LearningAttempt} from './learningAttempts';
import {structuralProgress} from './positionHints';
import {attemptFeedback,attemptRequest,type AttemptContext} from './attemptCoach';
import {OpeningCoachPanel} from './OpeningCoachPanel';
import {namedOpeningReply,openingDiscussion,openingPositionQuestion} from './openingCoach';
import {openingJourney,positionStory,storyQuestion} from './positionStory';
import {openingCourse,recordedOpeningCourse,startOpeningStudy,openingStep,openingReply,openingOverviewReply,openingDepthQuestion,openingGamesQuestion,extendOpeningStudy,wantsMoreOpeningMoves,type OpeningCourse} from './openingCourses';
import {OpeningStudyPanel} from './OpeningStudyPanel';
import {useOpeningExamples} from './useOpeningExamples';
import {useOpeningLesson} from './useOpeningLesson';
import {openingLessonEvidence} from './openingLessonEvidence';
import type {OpeningExample} from './openingExamples';
import type {OpeningRoute} from './openingCourses';
import {momentFor} from './criticalMoments';
import {OpeningGameStudyPanel} from './OpeningGameStudyPanel';
import {OpeningGameCard} from './OpeningGameCard';
import {startBrowserGame,startOpeningGame,returnToOpening,returnFromOpeningGameToAnalysis,gameStudyReply,recordedBrowserStudy,recordedReasonTarget} from './openingGameStudy';
import {GameBrowser} from './GameBrowser';
import type {BrowserGame} from './browserGames';
import {lichessCallbackPending} from './gameBrowserSources';
import {StudyHeader,StudyNavigationContext} from './StudyHeader';
import {studyConversation} from './studyConversation';
import {parseProposals,proposalPaths,proposedChoices,type ProposalDiscussion} from './moveProposals';
import {ProposalCoach} from './ProposalCoach';
import {studyNotes,studyOverview,studyReply,studyLineScore,candidateQuestion,studyCandidateReference} from './studyCommentary';
import {LineExplorer} from './LineExplorer';
import {startLineStudy,startRecordedLineStudy,selectLineMove,extendLine,retryLines,closeLineStudy,retainStudyLines,lineNarration,navigateLineStudy,linePositionQuestion} from './lineStudy';
import {PositionCoachPanel} from './PositionCoachPanel';
import {positionBrief,positionRequest,type PositionChoice} from './positionCoach';
import { CoachGuide } from './CoachGuide';
import { guideNarration,guideOverview,guideFollowUp } from './guideNarration';
import {historyStep} from './historyKeys';
import { guideHighlights } from './guideHighlights';
import { colorName, inspectTactic, pieceNames } from './tacticalEvidence';
import {checkedPieceHint,pieceHintColor} from './pieceHint';
import { RelatedGames } from './RelatedGames';
import { useStudyGames } from './useStudyGames';
import {comparedCoachRecommendation,resolveCoachTarget,moveLabel} from './coachTarget';
import { coachDemonstration,openedDemonstration,demonstrationLabel,opponentReplyDemonstration, asksForRelated } from './coachDemonstration';
import { explore, explorationMove, explorationSession,selectVariation,checkExploration,freePosition,editPosition,returnToPositionRoot,retryAttempt, type Exploration, type Demonstration } from './exploration';
import {ContinuationBuilder,continuationKey,type ContinuationUpdate} from './continuations';
import {asksForBetterAlternative,asksForHint,asksForPieceHint,challengesRecommendation,asksForReason,wantsReplyContinuation} from './coachIntent';
import {conversationLessonEvidence} from './lessonEvidence';
import {studyVariations,referencePath,type MoveReference} from './variations';
import type { RelatedGame } from './studyGames';
import { archiveGame, downloadPgn } from './records';
import { CapturedPieces } from './CapturedPieces';
import { EvalBar } from './EvalBar';
import { analysisKey, annotateMove, annotationsFor, capturedBy,formatScore } from './analysis';
import {qualifiedAssessment} from './analysisQueue';
import { useAnalysis } from './useAnalysis';
import { StockfishAnalysis } from './stockfish';
import { useBookData } from './useOpeningBook';
import { bookMoves } from './openings';
import { coachTimeline, coachReply, coachComment, type CoachMode } from './coach';
import { createGame, humanMove, opponentMove, opponentRequest, positionStatus, replay,
  restoreGame, STORAGE_KEY, takeBack, type GameSession, type Promotion } from './game';

function readSaved(): { game: GameSession | null; notice: string } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return { game: saved ? restoreGame(saved) : null, notice: '' };
  } catch {
    return { game: null, notice: 'Your previous game could not be restored. You can start a new one.' };
  }
}

function Modal({ open, title, children, onClose, closeButton=false,className }: { open: boolean; title: string; children: ReactNode; onClose: () => void;closeButton?:boolean;className?:string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current?.close();
  }, [open]);
  const closeLabel=`Close ${title.toLowerCase()}`;
  return <dialog ref={ref} aria-label={title} className={className} onCancel={onClose} onClose={onClose}>
    <div className="modal-heading"><h2>{title}</h2>{closeButton&&<button type="button" className="modal-close" aria-label={closeLabel} title={closeLabel} onClick={onClose}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}</div>{children}
  </dialog>;
}

export function App() {
  const [initial] = useState(readSaved);
  const [practiceGame, setGame] = useState<GameSession | null>(initial.game);
  const [studyOwner]=useState(()=>createGame('w',1200));
  const [cursor, setCursor] = useState<number | null>(null);
  const [coachMode, setCoachMode] = useState<CoachMode>(() => {
    try { const value = localStorage.getItem('chess-coach.coach.v1'); return value === 'heavy' || value === 'none' ? value : 'light'; } catch { return 'light'; }
  });
  const [chat, setChat] = useState<{ id:string; gameId:string; sessionId:string;studyId?:string;proposal?:ProposalDiscussion;recorded?:RecordedLine;moveReview?:boolean;reply?:string;pieceHint?:Color;replyContinuation?:MoveReference; scope:'game'|'analysis'; key:string; moves:string[];viewedMoves?:string[];viewedLabel?:string; question:string; answerQuestion?:string;topic?:CoachTopic;subject?:string;previousTurn?:CoachTurn; explainMore?:boolean; beforeReply?:boolean; label:string; error?:string; related:boolean;opening?:boolean;learning?:PositionLearning;intent?:'position'|'proposal'|'attempt';attempt?:LearningAttempt }[]>([]);
  const [exploration,setExploration] = useState<Exploration|null>(null);
  const game=practiceGame ?? (exploration ? studyOwner:null);
  const [gamesOpen,setGamesOpen]=useState(lichessCallbackPending);
  const returnFromLibrary=useRef<Exploration|null>(null);
  const [opportunityHintKey,setOpportunityHintKey] = useState<string>();
  const [explorationStack,setExplorationStack] = useState<Exploration[]>([]);
  const conversation = useRef<HTMLDivElement>(null);
  const shownCoachAnswers=useRef(new Map<string,{text:string;local:boolean}>());
  const keyboardMoveList=useRef<HTMLElement|null>(null);
  const keyboardFocusOrigin=useRef<HTMLElement|null>(null);
  const guideAnchor = useRef<HTMLDivElement>(null);
  const movePairAnchor=useRef<HTMLDivElement>(null);
  const positionAnchor=useRef<HTMLDivElement>(null);
  const lastReply = useRef<HTMLElement>(null);
  const [notice, setNotice] = useState(initial.notice);
  const [saveError, setSaveError] = useState(false);
  const [strength, setStrength] = useState(initial.game?.strength ?? 1200);
  const [side, setSide] = useState<Color>(initial.game?.human ?? 'w');
  const [selected, setSelected] = useState<Square | null>(null);
  const [restartOpen, setRestartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(()=>!initial.game && !lichessCallbackPending());
  const [mobileView,setMobileView]=useState<'coach'|'moves'>('coach');
  const [phoneLayout,setPhoneLayout]=useState<'fit'|'expanded'>('fit');
  const [largePhoneBoard,setLargePhoneBoard]=useState(false);
  const [detailsTab,setDetailsTab]=useState<'moves'|'evaluation'>('moves');
  const [historyCollapsed,setHistoryCollapsed]=useState(false);
  const [coachRatio,setCoachRatio]=useState(()=>{try{const value=Number(localStorage.getItem('chess-coach.coach-ratio.v1'));return value>=40&&value<=80?value:65;}catch{return 65;}});
  const playArea=useRef<HTMLElement|null>(null),workspaceElement=useRef<HTMLDivElement|null>(null);
  const followCoach=useRef(true);
  const parkedAnalysis=useRef<{gameId:string;revision:number;branch:Exploration;stack:Exploration[]}|null>(null);
  const [archiveError, setArchiveError] = useState('');
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [workerError, setWorkerError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>(() => {
    try { const saved=localStorage.getItem('chess-coach.pieces.v1');return isPieceStyle(saved) ? saved:'classic'; }
    catch { return 'classic'; }
  });
  const [boardTheme,setBoardTheme]=useState<BoardTheme>(()=>{
    try {const saved=localStorage.getItem('chess-coach.board.v1');return isBoardTheme(saved) ? saved:'sand';}
    catch {return 'sand';}
  });
  const [display, setDisplay] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('chess-coach.display.v1') ?? '{}');
      return { eval: typeof saved.eval === 'boolean' ? saved.eval : true, annotations: typeof saved.annotations === 'boolean' ? saved.annotations : true };
    } catch { return { eval: true, annotations: true }; }
  });
  const actualMoves = game?.moves ?? [];
  const viewedPly = cursor === null ? actualMoves.length : Math.min(cursor, actualMoves.length);
  const reviewing = viewedPly < actualMoves.length;
  const branch = exploration?.ownerId === game?.id ? exploration : null;
  useLayoutEffect(()=>{const element=playArea.current,workspace=workspaceElement.current;if(!element||!workspace)return;const update=()=>workspace.style.setProperty('--play-height',`${element.getBoundingClientRect().height}px`);update();const observer=new ResizeObserver(update);observer.observe(element);return()=>observer.disconnect();},[]);
  useEffect(()=>{try{localStorage.setItem('chess-coach.coach-ratio.v1',String(coachRatio));}catch{/* Keep the divider usable for this session. */}},[coachRatio]);
  const focusedStudy=branch?.lineStudy?.id??branch?.openingGame?.game.id??(branch?.guideActive?branch.origin:'');
  useEffect(()=>{setHistoryCollapsed(!!focusedStudy);if(focusedStudy)setMobileView('coach');},[focusedStudy]);
  const activeGameId=game?.id;
  const inAnalysis=!!branch;
  useLayoutEffect(()=>{
    if(activeGameId && phoneLayout==='fit' && window.matchMedia('(max-width: 620px) and (min-height: 600px)').matches) {
      workspaceElement.current?.scrollIntoView({block:'start'});
    }
  },[activeGameId,focusedStudy,inAnalysis,phoneLayout,largePhoneBoard]);
  const positionMode=!!branch?.editable;
  const [lineRequest,setLineRequest]=useState<{branchId:string;key:string;selected?:string;studyId:string}|null>(null);
  const conversationId=lineRequest?.studyId ?? studyConversation(branch);
  const gameViewMoves = useMemo(() => actualMoves.slice(0, viewedPly), [game, viewedPly]);
  const viewMoves = useMemo(() => branch ? branch.moves.slice(0,branch.cursor) : gameViewMoves,[branch,gameViewMoves]);
  const chess = useMemo(() => replay(viewMoves), [viewMoves]);
  const human = game?.human ?? side;
  const orientation = human;
  const lastGameQuestion = [...chat].reverse().find(item=>item.gameId===game?.id && item.scope==='game' && !item.error);
  const lastBranchQuestion = [...chat].reverse().find(item=>item.sessionId===branch?.id && (item.studyId ?? item.sessionId)===conversationId && item.scope==='analysis' && !item.error);
  const extraAnalysis=useMemo(()=>{
    const proposed=lastBranchQuestion?.proposal ? proposalPaths(lastBranchQuestion.proposal):lastBranchQuestion?.recorded?recordedPaths(lastBranchQuestion.recorded):[];
    const candidates=branch?.lineStudy && !branch.lineStudy.course ? (branch.variations ?? []).map(line=>line.moves.slice(0,line.start+1)):[];
    const selected=branch && !branch.lineStudy && viewMoves.length ? [viewMoves]:[];
    return [...proposed,...candidates,...selected];
  },[lastBranchQuestion?.id,branch?.lineStudy?.id,branch?.variations?.length,viewMoves]);
  const gameQuestionExtra=useMemo(()=>lastGameQuestion?.proposal ? proposalPaths(lastGameQuestion.proposal) : lastGameQuestion?.recorded ? recordedPaths(lastGameQuestion.recorded):[],[lastGameQuestion?.id]);
  const continuationBuilder=useRef<ContinuationBuilder|null>(null);
  const continuationCache=useRef(new Map<string,ContinuationUpdate>());
  const checking=!!branch?.guideActive && !!branch.variations?.some(line=>line.check?.state==='checking');
  const manualAnalysis = !!lastGameQuestion;
  const bookData = useBookData(gamesOpen || !!branch || manualAnalysis || display.annotations || coachMode !== 'none');
  const openingExamples=useOpeningExamples(!!game);
  const historyFocus=useMemo(()=>{
    if(!positionMode || branch?.lineStudy || branch?.source)return undefined;
    const journey=openingJourney(viewMoves,bookData);
    return journey?.departure ? viewMoves.slice(0,journey.departure):undefined;
  },[positionMode,branch?.lineStudy?.id,branch?.source,viewMoves,bookData]);
  const gameAnalysis = useAnalysis(game, !branch && (display.eval || coachMode !== 'none' || manualAnalysis || detailsTab==='evaluation'), !branch && (display.annotations || coachMode !== 'none' || manualAnalysis), viewedPly,lastGameQuestion?.moves,undefined,gameQuestionExtra);
  const branchGame = useMemo(()=>explorationSession(branch,game),[branch,game]);
  const branchQuestionNeedsAnalysis=!!(lastBranchQuestion?.recorded || lastBranchQuestion?.pieceHint);
  const recordedReview=branch?.openingGame?.library ? branch.openingGame.game.moves:undefined;
  const branchAnalysis = useAnalysis(branchGame,!!branch && (!checking||branchQuestionNeedsAnalysis),!!branch && (!checking||branchQuestionNeedsAnalysis),branch?.cursor ?? 0,lastBranchQuestion?.moves ?? historyFocus,branch?.continuationProofs,extraAnalysis,branch?.openingGame?.game.evidence,recordedReview);
  useEffect(()=>{
    if(branch?.guideActive && branch.teaching?.mode!=='hint' && branch.teaching && !branch.verificationId)setExploration(current=>current ? checkExploration(current):current);
  },[branch?.origin,branch?.guideActive,branch?.verificationId]);
  useEffect(()=>{
    if(!(branch?.guideActive || branch?.lineStudy) || !branch.verificationId || !branch.variations?.some(line=>line.check?.state==='checking'))return;
    const token=branch.verificationId,baseProofs=branch.continuationProofs ?? [],cacheKey=continuationKey(branch);
    const builder=new ContinuationBuilder(branch.variations,update=>{
      const proofs=[...baseProofs,...update.proofs];
      if(cacheKey && update.lines.every(line=>line.role==='illustration' || line.check?.state==='ready')) {
        if(continuationCache.current.size>=20)continuationCache.current.delete(continuationCache.current.keys().next().value!);
        continuationCache.current.set(cacheKey,{lines:update.lines,proofs});
      }
      setExploration(current=>{
      if(!current || current.verificationId!==token || !(current.guideActive || current.lineStudy))return current;
      const line=update.lines.find(item=>item.id===current.activeVariation) ?? update.lines[0];
      return {...current,variations:update.lines,moves:line.moves,cursor:Math.min(current.cursor,line.moves.length),savedLines:current.lineStudy ? current.savedLines:update.lines.filter(item=>item.id!==line.id).map(item=>item.moves),continuationProofs:proofs};
    });},()=>new StockfishAnalysis(),branch.replyLesson);
    continuationBuilder.current=builder;builder.prioritize(branch.activeVariation ?? 'main');void builder.run();
    return()=>{builder.dispose();if(continuationBuilder.current===builder)continuationBuilder.current=null;};
  },[branch?.verificationId,branch?.guideActive,branch?.lineStudy?.id]);
  useEffect(()=>{if(branch?.activeVariation)continuationBuilder.current?.prioritize(branch.activeVariation);},[branch?.activeVariation]);
  useEffect(()=>{
    const request=lastBranchQuestion?.replyContinuation;
    if(!request || !branch?.replyLesson || !branch.guideActive || request.lineId!==branch.activeVariation || request.ply!==branch.cursor+1 ||
      lastBranchQuestion.key!==analysisKey(branch.moves.slice(0,branch.cursor)) || !referencePath(branch.variations ?? [],request))return;
    setExploration(current=>current && current.id===branch.id && current.activeVariation===request.lineId && current.cursor+1===request.ply ? selectVariation(current,request):current);
  },[branch,lastBranchQuestion]);
  // A fresh question is a deliberate retry after an earlier worker failure.
  // Keep this tied to question identity so failed analysis cannot restart in a loop.
  useEffect(()=>{if(lastGameQuestion)gameAnalysis.retry(lastGameQuestion.moves);},[lastGameQuestion?.id]);
  useEffect(()=>{if(lastBranchQuestion) {
    if(challengesRecommendation(lastBranchQuestion.question))branchAnalysis.recheck(lastBranchQuestion.moves);
    else branchAnalysis.retry(lastBranchQuestion.moves);
  }},[lastBranchQuestion?.id,checking]);
  const analysis = branch ? branchAnalysis : gameAnalysis;
  const currentObservation = analysis.observations.get(analysisKey(viewMoves));
  const latestQuestion=branch ? lastBranchQuestion:lastGameQuestion;
  const hintOnBoard=!!latestQuestion?.pieceHint && latestQuestion.key===analysisKey(viewMoves);
  const hintedPiece=hintOnBoard ? checkedPieceHint(viewMoves,latestQuestion.pieceHint!,currentObservation):undefined;
  const trial=activeAttempt(branch?.attempt,viewMoves);
  const trialContext:AttemptContext|undefined=trial ? {attempt:trial,moves:viewMoves,assessment:branchAnalysis.assessments.get(analysisKey(trial.after)),observation:currentObservation,lessonObservation:branchAnalysis.observations.get(analysisKey(trial.root)),error:branchAnalysis.errors.get(analysisKey(trial.after)),learning:branch?.learning}:undefined;
  const trialFeedback=trialContext && (!branch?.lineStudy || viewMoves.length<=trialContext.attempt.after.length) ? attemptFeedback(trialContext):null;
  const positionSummary=positionBrief(viewMoves,branch?.source ? undefined:branch?.perspective ?? human,currentObservation,analysis.error,branch?.learning);
  const exploringRecordedPosition=!!(positionMode && !branch?.openingGame && !branch?.lineStudy && branch?.studyReturn?.openingGame?.library);
  const recordedPositionMoment=exploringRecordedPosition ? moveErrorMoment(viewMoves,analysis.assessments):null;
  const recordedReviewLines=exploringRecordedPosition ? recordedErrorLines(viewMoves,analysis.assessments.get(analysisKey(viewMoves))):[];
  const recordedLines=useMemo(()=>exploringRecordedPosition ? recordedCandidateLines(viewMoves,currentObservation):[],[exploringRecordedPosition,viewMoves,currentObservation]);
  if(exploringRecordedPosition && !chess.isGameOver()){
    positionSummary.title='Explore this position';
    const context=recordedPositionContext(viewMoves);
    const errorNote=!recordedPositionMoment && recordedErrorReply(viewMoves,analysis.assessments,[],{more:false,hint:false,imported:true,overview:true});
    const note=!recordedPositionMoment && !context.length ? recordedPositionNote(viewMoves):undefined;
    positionSummary.notes=[...(errorNote ? [errorNote]:[]),...(note ? [note]:context)];
    positionSummary.prompts=[];
    positionSummary.hintAvailable=false;
  }
  const progress=branch?.analysisRoot && structuralProgress(branch.analysisRoot,viewMoves,branchAnalysis.observations.get(analysisKey(branch.analysisRoot)));
  if(!exploringRecordedPosition && !trial && progress && (!positionSummary.opponentTurn)){positionSummary.notes=[progress.text];positionSummary.prompts=[progress.question];}
  if(branch?.lineStudy){const lessonRoot=branch.attempt?.root ?? branch.analysisRoot ?? [];const narration=lineNarration(branch,branchAnalysis.observations.get(analysisKey(lessonRoot)),branchAnalysis.observations.get(analysisKey(viewMoves.slice(0,-1))));positionSummary.notes=[narration.text,narration.question];positionSummary.prompts=[];}
  useEffect(()=>{
    if(!lineRequest)return;
    if(branch?.id!==lineRequest.branchId || analysisKey(viewMoves)!==lineRequest.key){setLineRequest(null);return;}
    const choices=positionBrief(viewMoves,branch.learner ?? human,currentObservation,analysis.error,changeLearning(lineRequest.key,branch.learning,'moves')).choices;
    if(!choices.length)return;
    setExploration(current=>{
      if(current?.id!==lineRequest.branchId)return current;
      const next=startLineStudy(current,choices,lineRequest.selected ?? choices[0].move);
      return next.lineStudy ? {...next,lineStudy:{...next.lineStudy,id:lineRequest.studyId}}:next;
    });setLineRequest(null);
  },[lineRequest,currentObservation,branch?.id,viewMoves]);
  const recentReviewPaths=[viewMoves,viewMoves.slice(0,-1)].filter(path=>path.length>0);
  const reviewPending=recentReviewPaths.some(path=>analysis.reviews.get(analysisKey(path))==='pending');
  const unavailableReview=recentReviewPaths.find(path=>analysis.reviews.get(analysisKey(path))==='unavailable');
  const historyMoves = branch?.moves ?? actualMoves;
  const allAnnotations = useMemo(() => annotationsFor(historyMoves, analysis.assessments), [historyMoves, analysis.assessments]);
  const annotations = display.annotations || branch ? allAnnotations : new Map();
  const captures = useMemo(() => capturedBy(chess), [chess]);
  const historicalEvidence=new Map([...gameAnalysis.assessments,...branchAnalysis.assessments]);
  const story=positionMode && !branch?.lineStudy && !branch?.source ? positionStory(viewMoves,human,bookData,historicalEvidence):null;
  const importedStudy=recordedBrowserStudy(branch);
  const activeCourse=branch?.lineStudy?.course;
  const lessonRequest=useMemo(()=>activeCourse && !activeCourse.generatedFor ? openingLessonEvidence(activeCourse,bookData):null,[activeCourse,bookData]);
  const publishOpeningLesson=useCallback((source:OpeningCourse,lesson:OpeningCourse)=>{
    setExploration(current=>{
      if(!current?.lineStudy || current.lineStudy.course!==source)return current;
      return {...current,lineStudy:{...current.lineStudy,course:lesson}};
    });
  },[]);
  const openingLesson=useOpeningLesson(activeCourse,lessonRequest,publishOpeningLesson);
  const course=useMemo(()=>{
    if(activeCourse)return activeCourse;
    if(importedStudy)return recordedOpeningCourse(importedStudy,bookData,openingExamples.data);
    return branch?.source ? null:openingCourse(branch?.studyReturn?.moves.slice(0,branch.studyReturn.cursor) ?? viewMoves,bookData,undefined,openingExamples.data);
  },[activeCourse,importedStudy,viewMoves,bookData,branch?.source,branch?.studyReturn,openingExamples.data]);
  const ownPly=chess.history({verbose:true}).map((move,index)=>({move,index})).reverse().find(item=>item.move.color===human)?.index;
  const ownPath=ownPly===undefined ? []:viewMoves.slice(0,ownPly+1);
  const ownGrade=annotateMove(analysis.assessments.get(analysisKey(ownPath)));
  const latestGrade=annotateMove(analysis.assessments.get(analysisKey(viewMoves)));
  const openingView=!branch?.lineStudy && !branch?.source && ![ownGrade,latestGrade].some(grade=>['mistake','blunder','miss'].includes(grade?.kind ?? '')) ? openingDiscussion(viewMoves,human,bookData):null;
  const openingNode=openingView?<OpeningCoachPanel discussion={openingView}/>:undefined;
  const recordedBooks = useMemo(() => bookData ? bookMoves(replay(historyMoves), bookData) : new Map(), [historyMoves, bookData]);
  const books = useMemo(() => display.annotations || branch ? new Map([...recordedBooks].filter(([index]) => !allAnnotations.has(index) || allAnnotations.get(index)?.kind === 'best')) : new Map(), [recordedBooks, allAnnotations, display.annotations,!!branch]);
  const canMove = branch ? branch.editable && !branch.lineStudy?.course && !chess.isGameOver() : !!game && !reviewing && !chess.isGameOver() && chess.turn() === human;
  const pending = !!game && !branch && !reviewing && !chess.isGameOver() && chess.turn() !== human;
  const contextFor = (moves:readonly string[],scope:'game'|'analysis'='game') => {
    const cache=scope==='analysis' ? branchAnalysis : gameAnalysis;
    const snapshot=scope==='analysis' && branch?.teaching && analysisKey(branch.teaching.moves)===analysisKey(moves) ? branch.teaching.assessment:undefined;
    const offered=scope==='analysis' && branch?.teaching ? branch.variations?.find(line=>{
      if(line.role==='illustration')return false;
      const generated=line.role==='better' ? moves.length>line.start:moves.length>branch.teaching!.moves.length;
      return generated && [line.moves,line.sourceMoves ?? []].some(path=>moves.length<=path.length && moves.every((san,index)=>path[index]===san));
    }):undefined;
    return {moves,book:bookData,analyzingPosition:scope==='analysis' && positionMode,human:scope==='analysis' ? branch?.source ? undefined : branch?.perspective ?? human : human,
      story:scope==='analysis' && !branch?.source ? positionStory(moves,human,bookData,historicalEvidence):null,offeredLine:(snapshot ? branch?.teaching?.offeredLine:undefined) ?? offered?.label,checkedFacts:snapshot && branch?.verificationId ? conversationLessonEvidence(branch):undefined,assessment:snapshot ?? cache.assessments.get(analysisKey(moves)),observation:cache.observations.get(analysisKey(moves))};
  };
  const settledGameNotes=useMemo(()=>{
    // When the analysis queue stops on a worker failure, board and opening facts can still be shown.
    const unavailable=gameAnalysis.errors.size>0;
    const settled=actualMoves.map((_,index)=>{
      const key=analysisKey(actualMoves.slice(0,index+1));
      return unavailable || coachReviewSettled(index+1,actualMoves.length,gameAnalysis.reviews.get(key),gameAnalysis.assessments.has(key));
    });
    // An opponent error can turn the next learner note into response feedback.
    return settled.map((ready,index)=>ready && (index===0 || (index%2?'b':'w')!==human || settled[index-1]));
  },[actualMoves,gameAnalysis.reviews,gameAnalysis.assessments,gameAnalysis.errors,human]);
  const gameComments=useMemo(()=>{
    const contexts=actualMoves.map((_,index)=>contextFor(actualMoves.slice(0,index+1)));
    return coachTimeline(contexts,coachMode,index=>settledGameNotes[index]).map(item=>({...item,key:analysisKey(actualMoves.slice(0,item.index+1)),san:actualMoves[item.index]}));
  },[actualMoves,bookData,gameAnalysis.assessments,coachMode,human,settledGameNotes]);
  const comments=gameComments.filter(item=>item.index<viewedPly);
  const gameAnnotations=useMemo(()=>annotationsFor(actualMoves,gameAnalysis.assessments),[actualMoves,gameAnalysis.assessments]);
  const gameOpportunities=useMemo(()=>new Map(actualMoves.flatMap((_,index)=>{
    if(!['inaccuracy','mistake','blunder'].includes(gameAnnotations.get(index)?.kind ?? ''))return [];
    const moves=actualMoves.slice(0,index+1);
    const opportunity=opponentOpportunity(moves,human,gameAnalysis.assessments.get(analysisKey(moves)));
    return opportunity ? [[index+1,opportunity] as const]:[];
  })),[actualMoves,human,gameAnnotations,gameAnalysis.assessments]);
  const liveOpportunity=canMove && !branch && coachMode!=='none' ? gameOpportunities.get(actualMoves.length):undefined;
  const currentGameKey=analysisKey(actualMoves),hintKey=`${game?.id}:${game?.revision}:${currentGameKey}`;
  const askedLiveWhy=gameOpportunities.has(actualMoves.length) && chat.some(item=>item.gameId===game?.id && item.beforeReply && !item.error && item.key===currentGameKey && asksForReason(item.answerQuestion ?? item.question));
  const showOpportunityHint=opportunityHintKey===hintKey || !!askedLiveWhy || !!liveOpportunity && liveOpportunity.grade.kind!=='blunder';
  const feedMoves=useMemo(()=>gameMoveCoaching(actualMoves,human,bookData,gameAnnotations,gameComments,coachMode,ply=>settledGameNotes[ply-1]),[actualMoves,human,bookData,gameAnnotations,gameComments,coachMode,settledGameNotes]);
  const chatGameMoves=branch?gameViewMoves:actualMoves;
  const visibleChat=chat.filter(item=>item.gameId===game?.id&&((!positionMode&&!branch?.openingGame)||item.scope==='analysis')&&(item.scope==='analysis'?item.sessionId===branch?.id&&(item.studyId??item.sessionId)===conversationId:questionPosition(item).length<=chatGameMoves.length&&questionPosition(item).every((san,index)=>chatGameMoves[index]===san)));
  const positionQuestions=questionsByPosition(visibleChat.filter(item=>item.scope==='game'),actualMoves);
  const startQuestions=positionQuestions.get('')??[];
  const feedGroups=groupCoachingMoves(feedMoves.map(entry=>({...entry,body:renderFeedBody(entry),questions:positionQuestions.get(entry.key)?.map(item=>renderChat(item,true))})).filter(entry=>entry.body||entry.questions?.length));
  const latestCoachRound=feedGroups.at(-1)?.number;
  const studyLibrary = useStudyGames(chat.some(item=>item.related));
  function renderFeedBody(entry:(typeof feedMoves)[number]) {
    if(coachMode==='none')return null;
    const opportunity=gameOpportunities.get(entry.ply);
    if(opportunity)return <>
      <p><CoachText text={`${opportunity.grade.label} (${opportunity.grade.symbol}).`}/></p>
      {opportunity===liveOpportunity ? <OpponentOpportunityHint hint={opportunity.hint} canReveal={!!opportunity.suggestion} showHint={showOpportunityHint}
        onHint={()=>setOpportunityHintKey(hintKey)} onReveal={()=>showOpponentReply(entry.moves)}/> :
        (entry.ply<actualMoves.length || showOpportunityHint || opportunity.grade.kind!=='blunder') && <p><CoachText text={opportunity.hint}/></p>}
    </>;
    const previousOpportunity=gameOpportunities.get(entry.ply-1);
    if(previousOpportunity) {
      const feedback=opponentOpportunityResponse(entry.moves,previousOpportunity,gameAnalysis.assessments.get(entry.key));
      if(feedback)return <p><CoachText text={feedback}/></p>;
      const review=gameAnalysis.reviews.get(entry.key);
      if(review==='pending')return <p role="status">Checking your response…</p>;
      if(review==='unavailable')return <p>Response feedback unavailable. <button type="button" className="coach-show" onClick={()=>gameAnalysis.retry(entry.moves)}>Retry feedback</button></p>;
    }
    return entry.opening?<OpeningCoachPanel discussion={entry.opening}/>:entry.comment?renderComment(entry.comment,true):null;
  }
  function renderComment(item:TimelineComment,embedded=false){
              const moves=actualMoves.slice(0,item.index+1),opportunity=gameOpportunities.get(item.index+1);
              const demo=opportunity ? null:coachDemonstration(contextFor(moves),'',item.text),origin=`comment-${item.key}`;
              const body=<>
                {!embedded&&<button className="coach-move-link" onClick={() => navigate(item.index + 1)}>{Math.floor(item.index / 2) + 1}{item.index % 2 ? '…' : '.'} {item.san}</button>}
                <p><CoachText text={opportunity ? `${opportunity.grade.label} (${opportunity.grade.symbol}). ${opportunity.hint}`:item.text} moves={demo ? openedDemonstration(demo).moves:moves} onMove={demo ? undefined:navigate} variations={demo ? studyVariations(openedDemonstration(demo)):undefined} onReference={demo ? reference=>showCoachReference(demo,origin,reference):undefined}/></p>
                {demo && <DemonstrationButton label={demonstrationLabel(demo)} active={branch?.origin===origin} onClick={()=>showDemonstration(demo,origin)}/>}
                {!demo && !opportunity && <button className="coach-show" type="button" onClick={()=>explorePosition(moves)}>Explore this position</button>}
              </>;
              return embedded?body:<article className="coach-message" key={item.key}>{body}</article>;
  }

  function renderChat(item:(typeof chat)[number],inTimeline=false){
              const query=item.answerQuestion ?? item.question;
              const historicalComparison=asksForBetterAlternative(query) || !!comparedCoachRecommendation(query);
              const viewedMoves=item.viewedMoves ?? item.moves,location=coachPositionContext(questionPosition(item));
              const attemptContext:AttemptContext|undefined=item.attempt ? {attempt:item.attempt,moves:viewedMoves,assessment:branchAnalysis.assessments.get(analysisKey(item.attempt.after)),observation:branchAnalysis.observations.get(analysisKey(viewedMoves)),lessonObservation:branchAnalysis.observations.get(analysisKey(item.attempt.root)),error:branchAnalysis.errors.get(analysisKey(item.attempt.after)),learning:item.learning}:undefined;
              const context={...contextFor(item.moves,item.scope),intent:item.opening?undefined:item.intent,explainMore:item.explainMore,learning:item.learning,attemptContext,viewed:{moves:viewedMoves,label:item.viewedLabel,observation:(item.scope==='analysis' ? branchAnalysis:gameAnalysis).observations.get(analysisKey(viewedMoves))}};
              const namedCandidate=studyCandidateReference(branch,item.moves);
              const candidateDiscussion=branch?.lineStudy && !branch.lineStudy.course && !item.proposal && !item.related && !storyQuestion(query) && (namedCandidate || !/\b\d+\.{1,3}|\b(?:my|opponent|black|white)(?:[’']s)? (?:last )?move\b/i.test(query));
              const discussionMoves=namedCandidate ? item.moves:viewedMoves;
              const discussionLine=branch?.variations?.find(line=>discussionMoves.every((san,index)=>line.moves[index]===san));
              const opportunity=item.scope==='game' && !item.intent && asksForReason(query) && item.key===analysisKey(actualMoves.slice(0,item.moves.length)) ? gameOpportunities.get(item.moves.length):undefined;
              const hintReply=opportunity && item.beforeReply ? (item.explainMore || opportunity.grade.kind!=='blunder') ? opportunity.followUp:opportunity.hint : undefined;
              const continuationReply=branch && item.replyContinuation ? guideFollowUp(branch,item.replyContinuation):undefined;
              const activeQuestion=item.id===(item.scope==='game' ? lastGameQuestion?.id:lastBranchQuestion?.id);
              const hintBoard=item.pieceHint && replay(item.moves);
              const hintOrigin=item.pieceHint && checkedPieceHint(item.moves,item.pieceHint,context.observation);
              const hintError=(item.scope==='analysis' ? branchAnalysis:gameAnalysis).errors.get(item.key);
              const pieceReply=hintBoard && (hintOrigin ? `Look at the ${pieceNames[hintOrigin.piece]} on ${hintOrigin.square}.`:
                hintBoard.isGameOver() ? 'The game is over at this position.':
                hintBoard.turn()!==item.pieceHint ? `It’s ${colorName(hintBoard.turn())}’s turn at this position.`:
                hintError || context.observation || !activeQuestion ? 'I couldn’t verify a piece hint for this position.':'I’m checking which piece to highlight…');
              const reviewReply=item.moveReview ? recordedErrorReply(item.moves,historicalEvidence,importedStudy?[importedStudy.game]:[],
                {more:!!item.explainMore,hint:asksForHint(query),imported:true,previousAnswer:item.previousTurn?.answer}) ??
                (!item.moves.length ? 'Select a move to review.' : historicalEvidence.has(item.key) ? `The checked comparison doesn’t mark ${item.label} as an error.` :
                  hintError ? `I couldn’t complete the comparison for ${item.label}.` : `I’m checking ${item.label} and its stronger alternative…`) : undefined;
              const reply= item.error ?? reviewReply ?? item.reply ?? (pieceReply || undefined) ?? hintReply ?? continuationReply ?? (item.related || item.proposal ? '' : historicalComparison ? coachReply(context,query):branch?.openingGame ? gameStudyReply(branch,item.intent==='position'?viewedMoves:item.moves,historicalEvidence,query,item.explainMore,item.intent==='position'?context.viewed.observation:context.observation,item.previousTurn?.answer):branch?.lineStudy?.course ? openingReply({...branch,moves:[...viewedMoves],cursor:viewedMoves.length},bookData,historicalEvidence,query,item.previousTurn?.answer):candidateDiscussion ? studyReply({...branch!,moves:[...discussionMoves],cursor:discussionMoves.length,activeVariation:discussionLine?.id ?? branch!.activeVariation},branchAnalysis.observations,branchAnalysis.assessments,query):coachReply(context,query) || opportunity?.hint || '');
              const demo= !item.recorded && !item.proposal && !item.error && !item.related && !item.intent && !item.reply && !item.pieceHint && !hintReply && !continuationReply && !positionMode && !branch?.openingGame ? coachDemonstration(context,query,reply) : null;
              const studyReason=(item.moveReview || !!branch?.openingGame?.library && (historicalComparison || asksForReason(query) || item.explainMore)) &&
                !item.error && !item.reply && !item.proposal && !item.recorded && !item.related && !item.intent && !asksForHint(query);
              const comparison=studyReason ? recordedErrorLines(item.moves,historicalEvidence.get(item.key)):[];
              const opened=demo ? openedDemonstration(demo):null;
              const openingPlanQuestion=!!branch?.lineStudy?.course && asksForPlan(query);
              const isManualReply=activeQuestion && !historicalComparison && !item.moveReview && !item.reply && !item.pieceHint && !item.error && !item.related && !item.proposal && !item.recorded && !item.replyContinuation && (!branch?.openingGame || studyReason) && (!branch?.lineStudy || openingPlanQuestion) && !item.opening && !item.attempt;
              const guideLine=isManualReply && branch?.replyLesson && branch.variations?.find(line=>line.moves.length>=item.moves.length && item.moves.every((san,index)=>line.moves[index]===san));
              const guideFacts=branch && guideLine ? [item.moves.length,item.moves.length-1].filter(ply=>ply>guideLine.start).map(ply=>guideNarration({...branch,moves:guideLine.moves,cursor:ply,activeVariation:guideLine.id})):undefined;
              const modelRequest=isManualReply ? localCoachEvidence(context,query,location.label,reply,{hintOnly:!!hintReply || !!item.reply,previous:item.previousTurn,guideFacts}):undefined;
              const renderReply=(text:string)=>text ? <p><CoachText text={text} moves={opened?.moves ?? item.moves} variations={opened ? studyVariations(opened):branch?.lineStudy ? branch.variations:undefined} preferredLine={branch?.activeVariation} onReference={demo ? reference=>showCoachReference(demo,item.id,reference):branch?.lineStudy ? navigateVariation:undefined}/></p> : <small className="coach-explanation-status" role="status">Explanation unavailable for {item.label}.</small>;
              const published=shownCoachAnswers.current.get(item.id);
              const answer=<>
                {item.recorded ? <RecordedLineCoach line={item.recorded} assessments={historicalEvidence} errors={analysis.errors} onRetry={path=>analysis.recheck(path,20)} onExplore={()=>{if(branch)setExplorationStack(current=>[...current,branch]);setExploration(freePosition(game!,item.recorded!.moves,cursor));setSelected(null);setPromotion(null);}}/> : item.proposal ? <ProposalCoach discussion={item.proposal} assessments={item.scope==='analysis' ? branchAnalysis.assessments:gameAnalysis.assessments} errors={item.scope==='analysis' ? branchAnalysis.errors:gameAnalysis.errors} human={branch?.source?undefined:human} onRetry={moves=>(item.scope==='analysis' ? branchAnalysis:gameAnalysis).recheck(moves,20)} onStudy={suggested=>compareProposals(item.proposal!,suggested)}/> : item.related && !item.error ? branch?.lineStudy?.course ? <div>{branch.lineStudy.course.routes.find(route=>route.id===branch.activeVariation)?.examples?.map(example=><OpeningGameCard key={example.id} game={example} note="A recorded game in the selected variation." onStudy={()=>showOpeningGame(example,branch.lineStudy!.course!.routes.find(route=>route.id===branch.activeVariation)!)}/>) ?? <p>Select a named reference variation for a matched example.</p>}</div>:<RelatedGames moves={item.moves} {...studyLibrary} onShow={match=>showRelated(match,`${item.id}-${match.game.id}`)}/> : <LocalCoachAnswer request={modelRequest} fallback={reply} active={activeQuestion} saved={published?.local ? published.text:undefined} render={renderReply} onShown={(text,local)=>shownCoachAnswers.current.set(item.id,{text,local})}/>}
                {activeQuestion && comparison.length===2 && <button className="coach-show" type="button" onClick={()=>openStudyComparison(item.moves,comparison)}>Compare both lines on the board</button>}
                {item.replyContinuation && branch && referencePath(branch.variations ?? [],item.replyContinuation) && <button type="button" className="coach-show" onClick={()=>navigateVariation(item.replyContinuation!)}>Go to this move</button>}
                {demo && <DemonstrationButton label={demonstrationLabel(demo)} active={branch?.origin===item.id} onClick={()=>showDemonstration(demo,item.id)}/>}
                {!positionMode && !branch?.openingGame && item.intent && !item.reply && !item.pieceHint && <button className="coach-show" type="button" onClick={()=>explorePosition(item.intent==='proposal' ? item.moves.slice(0,-1):item.moves)}>Explore this position</button>}
                {positionMode && item.intent==='proposal' && (()=>{const base=item.moves.slice(0,-1),board=replay(base),move=board.move(item.moves.at(-1)!);return <button type="button" className="coach-show" disabled={analysisKey(viewMoves)!==analysisKey(base)} onClick={()=>tryChoice({key:analysisKey(base),fen:move.before,move:move.lan,san:move.san,score:''})}>{move.color===human ? 'Explore':'Examine'} {move.san} line</button>;})()}
              </>;
              return <article ref={item.id===chat.at(-1)?.id ? lastReply : undefined} className={`coach-message${inTimeline?' coach-timeline-answer':''}`} key={item.id} data-coach-target={item.label} data-position-key={location.key} data-position-ply={location.ply}>
                <header className="coach-answer-heading"><small>{item.scope==='analysis'?'Analysis · ':''}{item.intent==='position'?location.label:`${item.label} · ${location.label}`}</small></header>
                <p className="coach-question"><CoachText text={item.question}/></p>
                {answer}
              </article>;
  }
  function showCoachElement(element:HTMLElement|null) {
    const panel=conversation.current;if(!panel || !element)return;
    panel.scrollTop+=element.getBoundingClientRect().top-panel.getBoundingClientRect().top;
  }
  useEffect(()=>{
    if(branch?.openingGame){conversation.current?.scrollTo({top:0});return;}
    if(branch?.guideActive) showCoachElement(guideAnchor.current);
  },[branch?.id,branch?.origin,branch?.guideActive,branch?.openingGame?.game.id]);
  useEffect(()=>{if(positionMode)showCoachElement(positionAnchor.current);},[branch?.id,positionMode]);
  useEffect(()=>{if(positionMode && branch?.lineStudy?.id)showCoachElement(positionAnchor.current);},[branch?.lineStudy?.id]);
  useEffect(()=>{if(positionMode && branch?.attempt?.id)showCoachElement(positionAnchor.current);},[branch?.attempt?.id]);
  useEffect(()=>{showCoachElement(lastReply.current);},[chat]);
  // A reply appends to the same round. Only a new round/first available note follows.
  useLayoutEffect(()=>{
    if(!branch&&!reviewing&&followCoach.current&&feedGroups.length)showCoachElement(movePairAnchor.current);
  },[game?.id,latestCoachRound,coachMode]);
  function openOpening(routeId?:string,ply=0) {
    if(!game || !course)return;
    const source=branch ?? freePosition(game,viewMoves,cursor);
    setLineRequest(null);setExploration(startOpeningStudy(source,course,routeId,ply));setSelected(null);setPromotion(null);
  }
  function backToAnalysis() {
    setLineRequest(null);setExploration(current=>current?.openingGame ? returnFromOpeningGameToAnalysis(current):current?.lineStudy ? closeLineStudy(current):current?.studyReturn?.openingGame ? current.studyReturn:current);setSelected(null);setPromotion(null);
  }
  function showOpeningGame(example:OpeningExample,route:OpeningRoute){
    if(!branch?.lineStudy?.course)return;setLineRequest(null);setExploration(startOpeningGame(branch,example,route));setSelected(null);setPromotion(null);
  }
  function browseGames(){
    setSettingsOpen(false);setGamesOpen(true);
  }
  function studyBrowserGame(entry:BrowserGame){
    if(!branch?.openingGame?.library && !branch?.studyReturn?.openingGame?.library)returnFromLibrary.current=branch;
    const owner=practiceGame ?? studyOwner;
    const source=returnFromLibrary.current ?? freePosition(owner,viewMoves,cursor);
    setExploration(startBrowserGame(source,entry));setLineRequest(null);
    setMobileView('coach');setGamesOpen(false);setSelected(null);setPromotion(null);
  }
  function backToGames(){
    setExploration(returnFromLibrary.current);setLineRequest(null);
    setSelected(null);setPromotion(null);browseGames();
  }
  function backToOpeningStudy(){setExploration(current=>current?returnToOpening(current):current);setSelected(null);setPromotion(null);}
  function moreOpeningMoves(){setExploration(current=>current?extendOpeningStudy(current):current);}
  function returnToGame() {
    parkedAnalysis.current=null;
    setCursor(branch ? branch.returnCursor : cursor);setExploration(null);setExplorationStack([]);setSelected(null);setPromotion(null);
  }
  function showDemonstration(requested:Demonstration,origin:string,position?:number|MoveReference) {
    if(!game) return;
    if(branch?.origin===origin && position===undefined) {returnToGame();return;}
    const demo=openedDemonstration(requested);
    if(branch) setExplorationStack(current=>[...current,branch]);
    let next=explore(game,demo,origin,branch ? branch.returnCursor : cursor);
    const key=continuationKey(next),cached=key ? continuationCache.current.get(key):undefined;
    if(cached) {const line=cached.lines[0];next={...next,variations:cached.lines,moves:line.moves,cursor:Math.min(next.cursor,line.moves.length),verificationId:crypto.randomUUID(),continuationProofs:cached.proofs,savedLines:cached.lines.slice(1).map(item=>item.moves)};}
    else next=checkExploration(next);
    next.guideActive=true;
    if(typeof position==='number')next.cursor=Math.max(0,Math.min(next.moves.length,position));
    else if(position)next=selectVariation(next,position);
    if(branch) {next.id=branch.id; if(origin.startsWith('analysis-comment-')) next.explanation={moves:[...viewMoves],text:coachComment(contextFor(viewMoves,'analysis'),coachMode) ?? '',origin};}
    setExploration(next);setSelected(null);setPromotion(null);
  }
  function showOpponentReply(moves:readonly string[]) {
    const demo=opponentReplyDemonstration(contextFor(moves));
    if(demo)showDemonstration(demo,`reply-${analysisKey(moves)}`,demo.focusPly);
  }
  function tryOtherGuideReplies() {
    if(!game || !branch)return;
    setExplorationStack(current=>[...current,branch]);
    setExploration(freePosition(game,viewMoves,branch.returnCursor));
    setSelected(null);setPromotion(null);
  }
  function showCoachReference(demo:Demonstration,origin:string,reference:MoveReference) {
    const requested=referencePath(studyVariations(openedDemonstration(demo)),reference);
    const existing=branch && referencePath(branch.variations ?? [],reference);
    if(branch?.origin===origin && requested && existing && analysisKey(requested)===analysisKey(existing))setExploration(current=>current ? selectVariation(current,reference):current);
    else showDemonstration(demo,origin,reference);
    setSelected(null);setPromotion(null);
  }
  function navigateVariation(reference:MoveReference) {
    setExploration(current=>{
      if(!current)return current;
      if(current.lineStudy)return selectLineMove(current,reference);
      const next=selectVariation(current,reference);
      return current.openingGame?.library ? {...next,guideActive:false}:next;
    });
    setSelected(null);setPromotion(null);
  }
  function revealContinuation() {
    const lesson=branch?.teaching;if(!lesson)return;
    const demo=coachDemonstration({moves:lesson.moves,assessment:lesson.assessment,human:lesson.human,book:bookData},'show why');
    if(demo)showDemonstration(demo,`${branch!.origin}-continuation`);
  }
  function chooseWorkspace(mode:'play'|'analysis') {
    setMobileView('coach');
    if(!game){setSettingsOpen(true);return;}
    if(mode==='play'){if(branch){const snapshot={gameId:game.id,revision:game.revision,branch,stack:explorationStack};returnToGame();parkedAnalysis.current=snapshot;}setCursor(null);return;}
    if(branch)return;
    const saved=parkedAnalysis.current;
    if(!reviewing&&saved?.gameId===game.id&&saved.revision===game.revision){setExploration(saved.branch);setExplorationStack(saved.stack);setSelected(null);setPromotion(null);}
    else analyzePosition();
  }
  function analyzePosition() {
    if(!game) return;
    if(branch) {setExploration(current=>current ? current.openingGame?editPosition({...current,openingGame:undefined,studyReturn:current},human):editPosition(current,human):current);return;}
    setExploration(freePosition(game,viewMoves,cursor));
    setSelected(null);setPromotion(null);
  }
  function setLearning(action:LearningAction) {
    if(action==='moves' || action==='scores'){openCandidates();return;}
    setExploration(current=>current ? {...current,learning:changeLearning(analysisKey(viewMoves),current.learning,action)}:current);
  }
  function chooseRecordedMove(reference:MoveReference) {
    setExploration(current=>current ? startRecordedLineStudy(current,recordedLines,reference):current);
    setLineRequest(null);setSelected(null);setPromotion(null);
  }
  function openStudyComparison(path:readonly string[],lines:ReturnType<typeof recordedErrorLines>) {
    if(lines.length)openRecordedStudyLines(lines,{lineId:lines[0].id,ply:path.length});
  }
  function openRecordedStudyLines(lines:ReturnType<typeof recordedErrorLines>,reference:MoveReference) {
    setExploration(current=>{
      if(!current || !(current.openingGame || current.studyReturn?.openingGame || recordedBrowserStudy(current)) || !lines.length)return current;
      const root=lines[0].moves.slice(0,lines[0].start);
      const source=editPosition({...current,openingGame:undefined,moves:[...root],cursor:root.length},human);
      const next=startRecordedLineStudy(source,lines,reference);
      return next.lineStudy ? {...next,studyReturn:current}:current;
    });
    setSelected(null);setPromotion(null);
  }
  function openCandidates() {
    if(!game)return;
    const source=branch ?? freePosition(game,viewMoves,cursor);
    const base=source.lineStudy ? {...source,lineStudy:undefined,variations:undefined,activeVariation:undefined,verificationId:undefined,savedLines:retainStudyLines(source)}:source;
    setExploration(base);setLineRequest({branchId:base.id,key:analysisKey(viewMoves),studyId:crypto.randomUUID()});setSelected(null);setPromotion(null);
  }
  function compareProposals(discussion:ProposalDiscussion,suggested:boolean) {
    if(!game)return;
    const choices=proposedChoices(discussion,branch ? branchAnalysis.assessments:gameAnalysis.assessments,suggested);
    if(!choices.length)return;
    const source=branch ?? freePosition(game,discussion.root,cursor);
    const base={...source,editable:true,openingGame:undefined,studyReturn:source.openingGame?source:source.studyReturn,moves:[...discussion.root],cursor:discussion.root.length,lineStudy:undefined,variations:undefined,activeVariation:undefined,attempt:undefined,verificationId:undefined,savedLines:source.lineStudy ? retainStudyLines(source):source.savedLines};
    setExploration(startLineStudy(base,choices,choices[0].move));setLineRequest(null);setSelected(null);setPromotion(null);
  }
  function tryAgain(strongerHint=false) {
    showCoachElement(positionAnchor.current);
    setExploration(current=>current ? retryAttempt(current,strongerHint):current);setSelected(null);setPromotion(null);
  }
  function tryChoice(choice:PositionChoice) {
    const choices=positionBrief(viewMoves,branch?.learner ?? human,currentObservation,analysis.error,changeLearning(analysisKey(viewMoves),branch?.learning,'moves')).choices;
    const options=choices.some(item=>item.move===choice.move) ? choices:[choice];
    setExploration(current=>current ? startLineStudy(current,options,choice.move):current);setLineRequest(null);setSelected(null);setPromotion(null);
  }
  function exploreReplies() {
    openCandidates();
  }
  function explorePosition(moves:readonly string[]) {
    if(!game)return;
    if(branch)setExploration(current=>current ? editPosition({...current,moves:[...moves],cursor:moves.length},human):current);
    else setExploration(freePosition(game,moves,cursor));
    setSelected(null);setPromotion(null);
  }
  function navigateAnalysis(ply:number) {
    setExploration(current=>current ? navigateLineStudy(current,ply):current);
    setSelected(null);setPromotion(null);
  }
  function showRelated(match:RelatedGame,origin:string) {
    if(!game) return;
    if(branch?.origin===origin) {returnToGame();return;}
    if(branch) setExplorationStack(current=>[...current,branch]);
    const next=explore(game,{title:`${match.game.white} – ${match.game.black}`,moves:match.game.moves,start:match.ply},origin,branch ? branch.returnCursor : cursor);
    if(branch) next.id=branch.id;
    next.guideActive=true;
    next.overview=match.relation;
    next.source={white:match.game.white,black:match.game.black,date:match.game.date,url:match.game.source,relation:match.relation};
    setExploration(next);setSelected(null);setPromotion(null);
  }

  function navigate(ply: number) {
    if(branch) {setExploration(null);setExplorationStack([]);}
    setCursor(ply >= actualMoves.length ? null : Math.max(0, ply));
    setSelected(null); setPromotion(null);
  }
  useEffect(()=>{
    const handle=(event:KeyboardEvent)=>{
      if(!game || document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]'))return;
      const step=historyStep(event,event.target instanceof Element ? event.target:null,!canMove);
      if(step===null)return;
      event.preventDefault();event.stopPropagation();
      const target=event.target instanceof Element?event.target:null;
      const focusScope=target?.closest<HTMLElement>('.coach-variation-tree, .analysis-moves, .history-scroll, .annotated-line') ?? (target===conversation.current&&keyboardFocusOrigin.current?.isConnected?keyboardFocusOrigin.current:target?.closest<HTMLElement>('.coach-conversation')) ?? null;
      if(focusScope)keyboardFocusOrigin.current=focusScope;
      if(branch) {
        const minimum=branch.guideActive ? Math.min(branch.start,branch.cursor):branch.lineStudy ? Math.min(branch.lineStudy.root.length,branch.cursor):0;
        const next=Math.max(minimum,Math.min(branch.moves.length,branch.cursor+step));
        if(next!==branch.cursor){keyboardMoveList.current=focusScope;navigateAnalysis(next);}
      } else {
        const next=Math.max(0,Math.min(actualMoves.length,viewedPly+step));
        if(next!==viewedPly){keyboardMoveList.current=focusScope;navigate(next);}
      }
    };
    window.addEventListener('keydown',handle,true);
    return()=>window.removeEventListener('keydown',handle,true);
  },[game,branch,viewedPly,canMove]);
  useLayoutEffect(()=>{
    const scope=keyboardMoveList.current;if(!scope)return;keyboardMoveList.current=null;
    const active=scope.isConnected?scope.querySelector<HTMLElement>('button[aria-current="step"], li[aria-current="step"] > button'):null;
    (active??conversation.current)?.focus({preventScroll:true});
  },[branch?.cursor,branch?.revision,viewedPly]);
  function askCoach(question:string) {
    if(!game) return;
    const scope=branch ? 'analysis' : 'game';
    const historicalComparison=asksForBetterAlternative(question) || !!comparedCoachRecommendation(question);
    const opening=branch?.lineStudy?.course;
    if(branch && importedStudy && !historicalComparison && !opening && !asksForPieceHint(question)) {
      const previous=lastBranchQuestion?.moveReview ? lastBranchQuestion:undefined;
      const query=continuedReasonQuestion(question,previous?.answerQuestion ?? previous?.question);
      const target=recordedReasonTarget(query,branch,importedStudy.game.moves,previous?.moves);
      if(target) {
        const key=analysisKey(target.moves);
        const prior=previous?.key===key ? previous:undefined;
        const shown=prior && !asksForHint(prior.answerQuestion ?? prior.question) ? shownCoachAnswers.current.get(prior.id)?.text:undefined;
        const previousTurn=prior && shown && !shown.startsWith('I’m checking') ?
          {question:prior.question,answer:shown.slice(0,1600),topic:'reason' as const}:undefined;
        setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch.id,studyId:conversationId,scope,key,
          moves:target.moves,viewedMoves:[...viewMoves],question,answerQuestion:query,label:target.label,error:target.error,
          moveReview:true,related:false,explainMore:!!previousTurn,previousTurn}]);
        return;
      }
    }
    const gameOpening=branch?.openingGame?.library && course?.plans ? course:undefined;
    const overview=gameOpening && !historicalComparison && !asksForHint(question) && !asksForReason(question) && !openingDepthQuestion(question)
      ? openingOverviewReply(gameOpening,gameOpening.routes[0],question):undefined;
    if(branch && (overview || opening?.routes[0].recorded && openingDepthQuestion(question) && !wantsMoreOpeningMoves(question))) {
      const previous=chat.filter(item=>item.gameId===game.id && item.sessionId===branch.id && item.studyId===conversationId && openingDepthQuestion(item.question))
        .map(item=>shownCoachAnswers.current.get(item.id)?.text ?? item.reply).filter(Boolean).join('\n\n');
      const reply=overview ?? openingReply(branch,bookData,historicalEvidence,question,previous);
      const moves=[...viewMoves];
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch.id,studyId:conversationId,scope,key:analysisKey(moves),moves,question,label:(overview ? gameOpening:opening)!.name,intent:'position',related:false,reply}]);
      return;
    }
    const inquiry=!historicalComparison && branch && guideInquiry(branch,question);
    if(branch && inquiry) {
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch.id,studyId:conversationId,scope,key:analysisKey(inquiry.moves),moves:inquiry.moves,question,label:inquiry.label,related:false,reply:inquiry.reply}]);
      return;
    }
    const retrying=positionMode && trial && viewMoves.length===trial.after.length &&
      (trialFeedback?.state==='refine' || trialFeedback?.state==='retry');
    const earlierClue=latestQuestion?.key===analysisKey(viewMoves) && asksForHint(latestQuestion.question);
    const strongerHint=!liveOpportunity && /\bhint\b/i.test(question) && learningRequest(question)==='more-hint' &&
      !!(retrying || earlierClue || branch?.learning?.key===analysisKey(viewMoves) && branch.learning.hintStep>0);
    if(asksForPieceHint(question) || strongerHint) {
      const restarted=retrying && branch ? retryAttempt(branch,true):undefined;
      const moves=restarted ? restarted.moves.slice(0,restarted.cursor):[...viewMoves];
      const studyId=restarted ? studyConversation(restarted):conversationId;
      const learner=pieceHintColor(question,branch?.source ? replay(moves).turn():branch?.learner ?? branch?.perspective ?? human);
      if(restarted){setExploration(restarted);setLineRequest(null);setPromotion(null);}
      setSelected(null);
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch?.id ?? game.id,studyId,scope,key:analysisKey(moves),moves,question,label:moveLabel(moves),intent:'position',related:false,pieceHint:learner}]);
      return;
    }
    const namedOpening=!branch?.lineStudy && !branch?.openingGame && namedOpeningReply(viewMoves,bookData,question);
    const positionAnswer=namedOpening || positionInquiry(viewMoves,question,positionMode ? positionSummary.prompts[0]:undefined);
    if(positionAnswer) {
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch?.id ?? game.id,studyId:conversationId,scope,key:analysisKey(viewMoves),moves:[...viewMoves],question,label:moveLabel(viewMoves),intent:'position',related:false,reply:positionAnswer}]);
      return;
    }
    if(branch?.replyLesson && branch.guideActive && wantsReplyContinuation(question)) {
      const active=branch.variations?.find(line=>line.id===branch.activeVariation);
      if(active) {
        const replyContinuation={lineId:active.id,ply:branch.cursor+1};
        if(replyContinuation.ply<=active.moves.length)navigateVariation(replyContinuation);
        else setExploration(current=>current ? extendLine(current):current);
        setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch.id,studyId:conversationId,scope,key:analysisKey(viewMoves),moves:[...viewMoves],question,label:moveLabel(viewMoves),related:false,replyContinuation}]);
        return;
      }
    }
    const hintRequest=learningRequest(question);
    const aboutActiveHint=hintRequest==='hint' || hintRequest==='more-hint' && /\bhint\b/i.test(question);
    if(liveOpportunity && aboutActiveHint && !/\bopening\b/i.test(question)) {
      const namedMove=/\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|O-O|\d+\s*(?:\.{1,3}|…))/.test(question);
      const namedTarget=namedMove ? resolveCoachTarget(question,actualMoves,human,viewedPly):undefined;
      if(!namedTarget || !namedTarget.error && analysisKey(namedTarget.moves)===analysisKey(actualMoves)) {
        const more=showOpportunityHint || hintRequest==='more-hint';
        const reply=more ? liveOpportunity.followUp:liveOpportunity.hint;
        if(!showOpportunityHint)setOpportunityHintKey(hintKey);
        setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:game.id,scope,key:analysisKey(actualMoves),moves:[...actualMoves],question,label:moveLabel(actualMoves),related:false,reply}]);
        return;
      }
    }
    if(branch?.lineStudy?.course && wantsMoreOpeningMoves(question)){
      const next=extendOpeningStudy(branch),added=next.moves.length-branch.moves.length;
      setExploration(next);setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch.id,studyId:conversationId,scope,key:analysisKey(viewMoves),moves:[...viewMoves],viewedMoves:[...viewMoves],question,label:branch.lineStudy!.course!.name,related:false,reply:added?`The board now shows ${Math.ceil(next.moves.length/2)} full moves. Click a move to see its position and any coaching note.`:'You’ve reached the end of this line. Choose another variation to compare what changes.'}]);return;
    }
    const recorded=resolveRecordedLine(question,branch?.source ? branch.openingGame?.game.moves ?? branch.moves:actualMoves);
    if(recorded){
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch?.id ?? game.id,studyId:conversationId,scope,key:analysisKey(recorded.moves),moves:recorded.moves,viewedMoves:[...viewMoves],question,label:recorded.label,related:false,recorded}]);return;
    }
    const discussingCandidates=!historicalComparison && candidateQuestion(branch,question);
    const discussingOpening=!historicalComparison && !!branch?.lineStudy?.course && /\b(?:why|explain|idea|purpose|history|historical|opening|when|who)\b/i.test(question) && !/\b(?:thinking|considering|try|would|could)\b/i.test(question);
    const proposalBase=branch?.lineStudy && !branch.lineStudy.course && /\b(?:either|instead|alternative)\b/i.test(question) ? branch.lineStudy.root:viewMoves;
    let proposal=discussingCandidates || discussingOpening ? null:parseProposals(question,proposalBase,positionBrief(proposalBase,human).prompts[0]);
    if(branch?.lineStudy && proposal && !proposal.entries.some(entry=>entry.uci)) {
      const root=branch.lineStudy.root,atRoot=parseProposals(question,root,positionBrief(root,human).prompts[0]);
      if(atRoot?.entries.some(entry=>entry.uci))proposal=atRoot;
    }
    if(proposal) {
      const target=proposalPaths(proposal)[0] ?? proposal.root;
      setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch?.id ?? game.id,studyId:conversationId,scope,key:analysisKey(target),moves:target,viewedMoves:[...viewMoves],viewedLabel:branch?.variations?.find(line=>line.id===branch.activeVariation)?.label ?? 'Selected position',question,label:proposal!.entries.length>1 ? 'Let’s compare these ideas':`Let’s look at ${proposal!.entries[0].san ?? proposal!.entries[0].text}`,related:false,proposal:proposal!}]);return;
    }
    const previous=scope==='game' ? lastGameQuestion?.moves ?? (comments.length ? gameViewMoves.slice(0,comments.at(-1)!.index+1) : undefined) : lastBranchQuestion?.moves ?? branch?.teaching?.moves;
    const referencePaths=branch ? [...studyVariations(branch).flatMap(line=>[line.moves,line.sourceMoves ?? []]),...(branch.teaching ? [branch.teaching.moves]:[])]:[];
    const requested=positionRequest(question,viewMoves);
    const openingQuestion=requested?.intent!=='position'&&((!!openingView && openingPositionQuestion(openingView,question)) || (!!story && storyQuestion(question)));
    const request=historicalComparison ? undefined:discussingOpening ? {intent:'position' as const,moves:[...viewMoves],label:'Opening discussion'}:discussingCandidates ? {intent:'position' as const,moves:[...viewMoves],label:'Candidate discussion'}:openingQuestion && requested?.intent!=='proposal' ? {intent:'position' as const,moves:[...viewMoves],label:`Opening · ${openingView?.title ?? openingJourney(viewMoves,bookData)?.family ?? 'Opening history'}`}:branch?.lineStudy && requested?.intent!=='proposal' && linePositionQuestion(question) ? {intent:'position' as const,moves:[...viewMoves],label:'This continuation'}:requested;
    const action=learningRequest(question);
    const learning=positionMode ? learningFor(analysisKey(viewMoves),branch?.learning):undefined;
    const resolved=request ?? resolveCoachTarget(question,branch?.moves ?? actualMoves,branch?.source ? undefined:branch?.perspective ?? human,branch?.cursor ?? viewedPly,previous,referencePaths);
    const discussing=positionMode && !openingQuestion && trial && (!branch?.lineStudy || request?.intent!=='position') && request?.intent!=='proposal' && !asksForRelated(question) && attemptRequest(question,trial,resolved.moves);
    const target=discussing ? {moves:[...trial.after],label:`Let’s look at ${moveLabel(trial.after)}`}:resolved;
    const turns=[...chat].reverse().filter(item=>item.gameId===game.id && item.scope===scope && (scope==='game' || item.sessionId===branch?.id && (item.studyId ?? item.sessionId)===conversationId));
    const answerQuestion=continuedReasonQuestion(question,turns[0]?.answerQuestion ?? turns[0]?.question);
    const targetKey=analysisKey(target.moves);
    const lastTurn=turns.find(item=>!item.error && item.key===targetKey);
    const lastAnswer=lastTurn && shownCoachAnswers.current.get(lastTurn.id)?.text;
    const previousTurn=lastTurn && lastAnswer ? {question:lastTurn.answerQuestion ?? lastTurn.question,answer:lastAnswer.slice(0,1600),topic:lastTurn.topic ?? coachTopic(lastTurn.question),subject:lastTurn.subject}:undefined;
    const {topic,subject}=coachFocus(answerQuestion,previousTurn);
    if(shownCoachAnswers.current.size>120) {
      const retained=new Set(chat.map(item=>item.id));
      for(const id of shownCoachAnswers.current.keys())if(!retained.has(id))shownCoachAnswers.current.delete(id);
    }
    const beforeReply=!branch && canMove && analysisKey(target.moves)===currentGameKey;
    const historicalOpportunity=scope==='game' && !beforeReply && gameOpportunities.has(target.moves.length);
    const recordedFollowUp=!!branch?.openingGame?.library && !request && !!lastTurn &&
      (refersToPreviousAnswer(question) || wantsReplyContinuation(question));
    const explainMore=(asksForReason(answerQuestion) || recordedFollowUp) && turns.some(item=>!item.error && (!historicalOpportunity || !item.beforeReply) && item.key===analysisKey(target.moves) && asksForReason(item.answerQuestion ?? item.question));
    if(positionMode && action && request?.intent!=='proposal' && (discussing || analysisKey(target.moves)===analysisKey(viewMoves)))setLearning(action);
    setChat(current=>[...current.slice(-99),{id:crypto.randomUUID(),gameId:game.id,sessionId:branch?.id ?? game.id,studyId:conversationId,scope,key:targetKey,moves:target.moves,viewedMoves:[...viewMoves],viewedLabel:branch?.variations?.find(line=>line.id===branch.activeVariation)?.label ?? (branch ? 'Analysis line':'Actual game'),question,answerQuestion,topic,subject,previousTurn,explainMore,beforeReply,label:target.label,error:'error' in target ? target.error:undefined,intent:discussing ? 'attempt':request?.intent,opening:openingQuestion,attempt:discussing ? trial:undefined,learning,related:asksForRelated(question) && !(branch?.lineStudy?.course && openingGamesQuestion(question))}]);
  }
  useEffect(() => {
    try { localStorage.setItem('chess-coach.coach.v1', coachMode); } catch { /* Session preference still works. */ }
  }, [coachMode]);

  useEffect(() => {
    try {
      localStorage.setItem('chess-coach.pieces.v1',pieceStyle);
      localStorage.setItem('chess-coach.board.v1',boardTheme);
    }
    catch { /* A visual preference can still be used when browser storage is unavailable. */ }
  }, [pieceStyle,boardTheme]);

  useEffect(() => {
    try { localStorage.setItem('chess-coach.display.v1', JSON.stringify(display)); }
    catch { /* Display preferences remain usable for this session. */ }
  }, [display]);

  useEffect(() => {
    try {
      if (practiceGame) localStorage.setItem(STORAGE_KEY, JSON.stringify(practiceGame));
      else localStorage.removeItem(STORAGE_KEY);
      setSaveError(false);
    } catch { setSaveError(true); }
  }, [practiceGame]);

  useEffect(() => {
    setWorkerError('');
    if (!practiceGame || reviewing || branch) return;
    const request = opponentRequest(practiceGame);
    if (!request) return;
    let active = true;
    let engine: StockfishAnalysis | undefined;
    let replyTimer: ReturnType<typeof setTimeout> | undefined;
    const started = performance.now();
    const timer = setTimeout(() => {
      try {
        const network = window.matchMedia('(pointer: coarse)').matches ? 'lite' : 'full';
        engine = new StockfishAnalysis({ role: 'opponent', strength: practiceGame.strength, network });
        void engine.choose(practiceGame.moves).then(move => {
          if (!active || !move) return;
          const result = { ...request, move };
          replyTimer = setTimeout(() => {
            if (!active) return;
            setGame(current => current ? opponentMove(current, result) : current);
          }, Math.max(0, 650 - (performance.now() - started)));
        }).catch(() => {
          if (active) setWorkerError('The computer could not finish its move. Your game is safe.');
        }).finally(() => engine?.dispose());
      } catch { if (active) setWorkerError('The computer could not start. Your game is safe.'); }
    }, 150);
    return () => { active = false; clearTimeout(timer); clearTimeout(replyTimer); engine?.dispose(); };
  }, [practiceGame, retry, reviewing, branch?.id]);

  function move(from: Square, to: Square, choice?: Promotion) {
    if(branch) {
      setExploration(current=>current?.id===branch.id && current.revision===branch.revision && current.cursor===branch.cursor ? explorationMove(current,from,to,choice) : current);
      setSelected(null);setPromotion(null);setNotice('');return;
    }
    if (reviewing) return;
    setGame(current => current && game && current.id === game.id && current.revision === game.revision ? humanMove(current, from, to, choice) : current);
    setSelected(null); setPromotion(null); setNotice('');
  }

  function selectSquare(square: Square) {
    if (!canMove) return;
    if (selected === square) { setSelected(null); return; }
    if (selected) {
      const options = chess.moves({ square: selected, verbose: true }).filter(item => item.to === square);
      if (options.length) {
        if (options.some(item => item.promotion)) setPromotion({ from: selected, to: square });
        else move(selected, square);
        return;
      }
    }
    setSelected(chess.get(square)?.color === (branch ? chess.turn() : human) ? square : null);
  }

  const status = branch ? 'Game paused' : reviewing ? `Review · ${viewedPly}/${actualMoves.length}` : game ? positionStatus(chess, human) : '';
  const lastMove = chess.history({ verbose: true }).at(-1);
  const setupProps = {
    controlsOnly:true,
    game:practiceGame, side, strength, pieceStyle, coachMode, onCoachMode: setCoachMode, showEval: display.eval, showAnnotations: display.annotations,
    onSide: setSide,
    onStrength: setStrength,
    onShowEval: (show: boolean) => setDisplay(current => ({ ...current, eval: show })),
    onShowAnnotations: (show: boolean) => setDisplay(current => ({ ...current, annotations: show })),
    onPieceStyle: setPieceStyle,
    onStart: () => { setExploration(null);setExplorationStack([]); setCursor(null); setChat([]);shownCoachAnswers.current.clear(); setGame(createGame(side, strength)); setSelected(null); setNotice(''); setSettingsOpen(false); },
    onTakeBack: () => { setExploration(null);setExplorationStack([]); setCursor(null); setChat([]);shownCoachAnswers.current.clear(); setGame(current => current ? takeBack(current) : current); setSelected(null); setPromotion(null); setNotice(''); },
    onNewGame: () => { setSettingsOpen(false); setArchiveError(''); setRestartOpen(true); },
    onExport: () => { if (practiceGame) downloadPgn(practiceGame); },
    analyzing:!!branch?.editable,
    onAnalyze:()=>{setSettingsOpen(false);if(branch?.editable)returnToGame();else analyzePosition();},
  };

  function replaceGame() {
    try { if (practiceGame) archiveGame(practiceGame, localStorage); }
    catch { setArchiveError('Could not archive this game. Download its PGN or free browser storage before starting a new game.'); return; }
    setExploration(null);setExplorationStack([]);setCursor(null); setChat([]);shownCoachAnswers.current.clear(); setGame(null); setSelected(null); setPromotion(null); setRestartOpen(false); setNotice('');
    // On a phone the setup lives in a dialog, outside the three-part playing view.
    setSettingsOpen(true);parkedAnalysis.current=null;
  }

  return <PieceStyleContext.Provider value={pieceStyle}><div className="app-shell">
    <header className="app-header">
      <a className="brand" href="./" aria-label="Chess Coach home"><span className="brand-mark"><Piece type="n" color="w" style="classic" /></span><span className="brand-name">Chess Coach<span className="brand-dot">.</span></span></a>
      <nav className="workspace-modes" aria-label="Workspace">
        <div className="workspace-tabs" role="tablist" aria-label="Workspace mode" onKeyDown={workspaceTabKeys}>
          <button type="button" role="tab" aria-selected={!branch&&!reviewing} onClick={()=>chooseWorkspace('play')}>Play</button>
          <button type="button" role="tab" aria-selected={!!branch||reviewing} disabled={!game} onClick={()=>chooseWorkspace('analysis')}>Analysis</button>
        </div>
        <button type="button" className="browse-games-button" aria-haspopup="dialog" onClick={browseGames}>Browse games</button>
      </nav>
      <div className="header-actions" data-history-keys="ignore"><PieceStylePicker value={pieceStyle} theme={boardTheme} onChange={setPieceStyle}/>
      <BoardThemePicker value={boardTheme} onChange={setBoardTheme}/>
      <button type="button" className="header-setup" aria-label="Game settings" onClick={()=>setSettingsOpen(true)}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="var(--surface)"/><circle cx="15" cy="17" r="3" fill="var(--surface)"/></svg><span>Setup</span></button></div>
    </header>
    <main>
      <div className="workspace" ref={workspaceElement} data-phone-layout={phoneLayout} data-studying={inAnalysis} data-board-size={largePhoneBoard?'large':'standard'}>
        <section ref={playArea} className="play-area" aria-label="Play chess" tabIndex={-1}>
          <div className="player-row opponent-row"><span className="player-identity"><Piece type="n" color={human==='w'?'b':'w'}/><span>{branch?.source?`${branch.source.white} – ${branch.source.black}`:game?`Computer · ${game.strength}`:'Practice computer'}</span></span><span className="turn-status" role="status" aria-live="polite">{workerError?'Computer paused':status}</span>{pending&&!workerError&&<span className="thinking-indicator" aria-label="Computer is thinking"><i/><i/><i/></span>}<div className="computer-captures"><CapturedPieces pieces={captures[human==='w'?'b':'w']} color={human} owner={branch?(human==='w'?'Black':'White'):'Computer'}/></div></div>
          <div className={`board-layout ${display.eval || branch ? 'has-eval' : ''} ${branch ? 'analysis-mode' : ''}`}>
            {(display.eval || branch) && <EvalBar observation={currentObservation?.fen === chess.fen() ? currentObservation : undefined} human={human} error={analysis.error} />}
            <Board key={orientation} chess={chess} theme={boardTheme} orientation={orientation} selected={selected} onSquare={selectSquare} canMove={canMove} historyKeysEnabled={!!game && !canMove} highlights={hintOnBoard ? undefined:guideHighlights(branch)} hintSquare={hintedPiece?.square} annotation={annotations.get(viewMoves.length - 1)} book={books.get(viewMoves.length - 1)} recentAnnotations={reviewing || branch ? undefined : annotations} recentBooks={reviewing || branch ? undefined : books} />
          </div>
          <div className="board-player human-row"><span>{branch?.source?(human==='w'?'White':'Black'):`You · ${human==='w'?'White':'Black'}`}</span><div className="user-captures"><CapturedPieces pieces={captures[human]} color={human==='w'?'b':'w'} owner={branch?(human==='w'?'White':'Black'):'You'}/></div><span className="board-progress">{branch?.cursor??viewedPly}/{historyMoves.length}</span></div>
          <BoardNavigation ply={branch?.cursor??viewedPly} moves={historyMoves} analysis={!!branch} hasGame={!!game} onNavigate={branch?navigateAnalysis:navigate} onReturn={branch?returnToGame:reviewing?()=>setCursor(null):undefined} canTakeBack={!!game?.moves.length&&!branch} onTakeBack={setupProps.onTakeBack} onNewGame={()=>game?setupProps.onNewGame():setSettingsOpen(true)} largeBoard={largePhoneBoard} onToggleBoardSize={()=>setLargePhoneBoard(large=>!large)}/>
          {workerError && <div className="error-notice" role="alert">{workerError} <button onClick={() => setRetry(value => value + 1)}>Retry move</button></div>}
          {notice && <p className="notice" role="status">{notice}</p>}
        </section>
        <div className="learning-workspace" data-mobile-view={mobileView}>
          <div className="workspace-context"><span className="context-dot"/><span>{branch?.openingGame?branch.openingGame.library?'Game study':`Example game · ${branch.openingGame.courseName}`:branch?.lineStudy?.course?`Opening study · ${branch.lineStudy.course.name}`:branch?.lineStudy?'Candidate study':branch?.guideActive?'Coach demonstration':branch?'Position analysis':reviewing?'Game review':'Your game'}</span></div>
          <nav className="mobile-panel-tabs" data-history-keys="ignore" aria-label="Learning panels">
            <div className="mobile-panel-options" onKeyDown={workspaceTabKeys}>
              <button type="button" aria-pressed={mobileView==='coach'} onClick={event=>{
                setMobileView('coach');
                event.currentTarget.scrollIntoView({block:'start'});
              }}>Coach</button>
              <button type="button" aria-pressed={mobileView==='moves'} onClick={event=>{
                setMobileView('moves');
                event.currentTarget.scrollIntoView({block:'start'});
              }}>Moves</button>
            </div>
            <button type="button" className="mobile-board-jump" onClick={()=>{
              playArea.current?.focus({preventScroll:true});
              playArea.current?.scrollIntoView({block:'start'});
            }}>Board ↑</button>
            <button type="button" className="phone-layout-toggle" onClick={event=>{
              const toggle=event.currentTarget;
              if(phoneLayout==='expanded') {
                setPhoneLayout('fit');
              } else {
                setPhoneLayout('expanded');
                requestAnimationFrame(()=>toggle.scrollIntoView({block:'start'}));
              }
            }}>{phoneLayout==='fit'?'Expand panel':'Fit screen'}</button>
          </nav>
          <div className={`learning-split${historyCollapsed?' coach-focused':''}`} style={{'--coach-share':`${coachRatio}fr`,'--moves-share':`${100-coachRatio}fr`} as CSSProperties}>
            <div className="coach-pane" id="coach-pane">
        <section className={`coach-panel${branch?.lineStudy || branch?.openingGame ? ' has-line-study':(openingView || story) && (positionMode || coachMode!=='none') ? ' has-opening-context':''}`} aria-label="Coach" data-learner={branch?.source ? undefined:human}>
          <div className="section-heading coach-heading"><h2>Coach</h2><OpeningMenuButton disabled={!game||!course||(!importedStudy&&!activeCourse&&!openingExamples.data)} active={!!branch?.lineStudy?.course} onOpen={()=>branch?.lineStudy?.course?backToAnalysis():openOpening()}/>{!branch?.source && <CoachModeControl compact value={coachMode} onChange={setCoachMode}/>}<button className="focus-coach" type="button" aria-label={historyCollapsed?'Show moves panel':'Focus on coach'} title={historyCollapsed?'Show moves panel':'Focus on coach'} aria-pressed={historyCollapsed} onClick={()=>setHistoryCollapsed(value=>!value)}><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={historyCollapsed?'M4 11h12M7 14l3 3 3-3':'M4 9h12M7 6l3-3 3 3'}/></svg></button></div>
          {(branch?.lineStudy||branch?.openingGame||branch?.studyReturn?.openingGame||lineRequest)&&<nav className="study-return-navigation" aria-label="Study navigation">{branch?.lineStudy?.course&&!branch.studyReturn?.openingGame&&<button type="button" onClick={returnToGame}>Back to game</button>}{branch?.openingGame&&<button type="button" onClick={branch.openingGame.library?backToGames:backToOpeningStudy}>{branch.openingGame.library?'Back to games':'Back to opening study'}</button>}{!branch?.openingGame?.library&&<button type="button" onClick={backToAnalysis}>{!branch?.openingGame&&branch?.studyReturn?.openingGame?'Back to game study':branch?.lineStudy?.recorded?'Back to position':'Back to analysis'}</button>}</nav>}
          <StudyNavigationContext.Provider value={!!(branch?.lineStudy||branch?.openingGame||branch?.studyReturn?.openingGame||lineRequest)}>
          <div ref={conversation} className="coach-conversation" tabIndex={0} aria-label="Coach conversation" onScroll={event=>{const el=event.currentTarget;followCoach.current=el.scrollHeight-el.clientHeight-el.scrollTop<48;}}>
            {!recordedReview && (display.annotations || branch) && lastMove && reviewPending && <p className="move-review-status" role="status">Reviewing recent moves…</p>}
            {(display.annotations || branch) && lastMove && unavailableReview && <p className="move-review-status" role="status" title={analysis.errors.get(analysisKey(unavailableReview))}>Review unavailable for {moveLabel(unavailableReview)} <button type="button" onClick={()=>analysis.retry(unavailableReview)}>Retry review</button></p>}

            {!game&&<div className="coach-welcome"><OpeningMark/><h3>A thoughtful game of chess.</h3><p>Choose your side and the computer’s strength. Take your time, explore ideas and ask the coach whenever you need it.</p><button className="study-action" type="button" onClick={()=>setSettingsOpen(true)}>Set up a game</button></div>}
            {branch && <>
            {branch.savedLines.length>0 && !branch.guideActive && !branch.lineStudy && !branch.openingGame && <label className="saved-lines">Analysis lines<select aria-label="Saved analysis lines" value="" onChange={event=>{
              const line=branch.savedLines[Number(event.target.value)];if(!line)return;
              setExploration(current=>current ? {...current,moves:line,cursor:line.length,savedLines:[...current.savedLines.filter(saved=>saved!==line),current.moves],revision:current.revision+1,teaching:undefined,variations:undefined,activeVariation:undefined,guideActive:false,explanation:undefined,perspective:current.source ? undefined:current.perspective ?? human,title:'Alternative line',editable:true} : current);
            }}><option value="" disabled>Select a line…</option>{branch.savedLines.map((line,index)=><option value={index} key={index}>Line {index+1}: {line.slice(-4).join(' ')}</option>)}</select></label>}
            {explorationStack.length>0 && <button className="text-button" onClick={()=>{setExploration(explorationStack.at(-1)!);setExplorationStack(current=>current.slice(0,-1));setSelected(null);}}>Back to previous analysis</button>}
            </>}
            {branch?.openingGame&&<OpeningGameStudyPanel state={branch} assessments={historicalEvidence} observation={branchAnalysis.observations.get(analysisKey(viewMoves))} book={bookData}
              review={recordedReview ? {states:branchAnalysis.reviews,interrupted:branchAnalysis.recordedInterrupted,retry:branchAnalysis.retryRecorded}:undefined}
              onSelect={navigateAnalysis}
              onOpening={branch.openingGame.library?backToGames:backToOpeningStudy} onAnalysis={backToAnalysis}
              onVariation={branch.openingGame.library?navigateVariation:undefined} onStudyLines={openRecordedStudyLines} onExplore={branch.openingGame.library?analyzePosition:undefined}/> }
            {positionMode && !branch?.openingGame && <div ref={positionAnchor}>
              {lineRequest ? <section className="pending-study" aria-label="Candidate study loading"><StudyHeader title="Candidate lines" onBack={backToAnalysis}/><p role="status">Finding and checking the candidate moves…</p></section> : branch?.lineStudy?.course ? (()=>{
                const step=openingStep(branch,bookData,historicalEvidence);if(!step)return null;
                return <OpeningStudyPanel state={branch} step={step} modelState={openingLesson.state} onRetryLesson={openingLesson.retry} onRoute={id=>setExploration(current=>current?.lineStudy?.course ? startOpeningStudy(current,current.lineStudy.course,id):current)} examplesError={openingExamples.error} examplesLoaded={!!openingExamples.data} onMore={moreOpeningMoves} onGame={showOpeningGame} onSelect={navigateVariation} onPrevious={()=>navigateAnalysis(Math.max(0,branch.cursor-1))} onNext={()=>navigateAnalysis(branch.cursor+1)} onBack={backToAnalysis}/>;
              })() : branch?.lineStudy ? (()=>{
                const lines=(branch.variations ?? []).map(line=>({...line,score:studyLineScore(line,branchAnalysis.observations,branchAnalysis.assessments)}));
                const active=lines.find(line=>line.id===branch.activeVariation),loading=lines.some(line=>line.check?.state==='checking'),failed=lines.some(line=>line.check?.state==='unavailable');
                const checked=lines.reduce((sum,line)=>sum+Math.max(0,line.moves.length-(line.check?.known ?? line.moves.length)),0),planned=lines.reduce((sum,line)=>sum+Math.max(0,(line.check?.target ?? line.moves.length)-(line.check?.known ?? line.moves.length)),0);
                const selectedScore=currentObservation?.fen===chess.fen() && currentObservation.depth>=16 && currentObservation.lines[0] ? formatScore(currentObservation.lines[0].score):undefined;
                return <LineExplorer backLabel={branch.studyReturn?.openingGame ? 'Back to game study':branch.lineStudy.recorded ? 'Back to position':undefined} explanation={studyOverview(branch)} notes={studyNotes(branch,branchAnalysis.observations,historicalEvidence)} selectedScore={selectedScore} lines={lines} activeLine={branch.activeVariation ?? ''} ply={branch.cursor} start={branch.lineStudy.root.length} status={loading ? `Checking continuations · ${checked}/${planned} positions`:failed ? 'Continuation check unavailable':'Available continuations checked'} loading={loading} terminal={!active || replay(active.moves).isGameOver()} onSelect={navigateVariation} onBack={()=>navigateAnalysis(Math.max(branch.lineStudy!.root.length,branch.cursor-1))} onNext={()=>navigateAnalysis(branch.cursor+1)} onExtend={()=>setExploration(current=>current ? extendLine(current):current)} onRetry={()=>setExploration(current=>current ? retryLines(current):current)} onClose={backToAnalysis}/>;
              })() : <PositionCoachPanel examplesReady={!!openingExamples.data} examplesError={openingExamples.error} moment={exploringRecordedPosition ? recordedPositionMoment:momentFor(viewMoves,historicalEvidence)} recordedPosition={exploringRecordedPosition} recordedLines={recordedLines} onRecordedMove={chooseRecordedMove} reviewLines={recordedReviewLines} onReviewMove={reference=>openRecordedStudyLines(recordedReviewLines,reference)} brief={positionSummary} opening={openingNode} story={story} course={course} feedback={exploringRecordedPosition ? undefined:trialFeedback} onExploreReplies={exploreReplies} onTryAgain={()=>tryAgain()} onAttemptHint={()=>askCoach('Another hint')} onRetryAttempt={()=>trial && branchAnalysis.recheck(trial.after)} onLearning={setLearning} onTry={tryChoice} onAsk={askCoach} onRetry={()=>analysis.retry(viewMoves)} onReset={branch && analysisKey(viewMoves)!==analysisKey(branch.analysisRoot ?? branch.moves.slice(0,branch.start)) ? ()=>{setExploration(current=>current ? returnToPositionRoot(current):current);setSelected(null);setPromotion(null);}:undefined}/>}
            </div>}
            {!branch&&<div className="coach-game-timeline" aria-label="Game coaching timeline">
              {startQuestions.length>0&&<section className="coach-start-questions" aria-label="Starting position discussion"><button type="button" className="coach-timeline-move" onClick={()=>navigate(0)}>Starting position</button>{startQuestions.map(item=>renderChat(item,true))}</section>}
              {feedGroups.map(group=><div key={`${game?.id}:${group.number}`} ref={group.number===latestCoachRound?movePairAnchor:undefined}><CoachMovePair number={group.number} entries={group.entries} currentPly={viewedPly} onSelect={navigate}/></div>)}
            </div>}
            {branch&&!positionMode&&!branch.openingGame&&comments.map(item=>renderComment(item))}
            {branch&&visibleChat.map(item=>renderChat(item))}
            {branch && !branch.openingGame && !branch.guideActive && !positionMode && (()=>{
              const moves=branch.explanation?.moves ?? viewMoves;
              const text=branch.explanation?.text ?? coachComment(contextFor(moves,'analysis'),coachMode);
              if(!text)return null;
              const origin=branch.explanation?.origin ?? `analysis-comment-${analysisKey(moves)}`;
              const demo=coachDemonstration(contextFor(moves,'analysis'),'',text);
              return <article className="coach-message"><small>Analysis · {moveLabel(moves)}</small><p><CoachText text={text} moves={demo ? openedDemonstration(demo).moves:moves} variations={demo ? studyVariations(openedDemonstration(demo)):undefined} onReference={demo ? reference=>showCoachReference(demo,origin,reference):undefined}/></p>{demo && <DemonstrationButton label={demonstrationLabel(demo)} active={branch.origin===origin} onClick={()=>showDemonstration(demo,origin)}/>}</article>;
            })()}
            {branch?.source && !branch.openingGame && !branch.lineStudy?.course && !branch.lineStudy?.recorded && !exploringRecordedPosition && <article className="coach-message"><p>{branch.source.relation} We’re studying {branch.source.white} – {branch.source.black}. Step through a move, then ask why it was strong or where it went wrong.</p>{branch.source.url && <a className="study-source" href={branch.source.url} target="_blank" rel="noreferrer">Game source</a>}</article>}
            {branch?.guideActive && !branch.openingGame && (()=>{const text=guideOverview(branch),active=branch.variations?.find(line=>line.id===branch.activeVariation);
              const details=[text.details,guideSimilarReplyNote(branch,actualMoves)].filter(Boolean).join('\n\n');
              return <div ref={guideAnchor}>
              <CoachGuide onRetry={()=>setExploration(current=>current ? {...current,verificationId:crypto.randomUUID(),variations:current.variations?.map(line=>line.check?.state==='unavailable' ? {...line,check:{...line.check,state:'checking'}}:line)}:current)} title={branch.title} overview={text.overview} details={details} stepText={guideNarration(branch)} step={branch.cursor} total={branch.moves.length} moves={branch.moves} startPly={branch.start} variations={branch.variations ?? studyVariations(branch)} activeVariation={branch.activeVariation} onReference={navigateVariation} onNavigate={navigateAnalysis} onPrevious={()=>navigateAnalysis(Math.max(branch.start,branch.cursor-1))} onNext={()=>navigateAnalysis(branch.cursor+1)} onClose={returnToGame} onReveal={branch.teaching?.mode==='hint' && !!inspectTactic(branch.teaching.assessment) ? revealContinuation : undefined}
                onExtend={branch.replyLesson && active?.check?.state==='ready' && !replay(active.moves).isGameOver() ? ()=>setExploration(current=>current ? extendLine(current):current):undefined}
                onExplore={branch.replyLesson && !chess.isGameOver() ? tryOtherGuideReplies:undefined}/>
            </div>;})()}
            {game && !branch && coachMode === 'heavy' && viewMoves.length>0 && !chess.isGameOver() && (analysis.error || analysis.reviews.get(analysisKey(viewMoves))==='pending') && <p className="coach-analysis-state">{analysis.error || 'Analyzing this move…'}</p>}
          </div>
          </StudyNavigationContext.Provider>
        </section>
              <CoachComposer enabled={!!game} contextLabel={game?coachPositionContext(viewMoves).label:undefined} onAsk={askCoach}/>
            </div>
            {!historyCollapsed&&<WorkspaceDivider value={coachRatio} onChange={setCoachRatio}/>}
            <section className="history-card" id="moves-pane" aria-label="Moves and evaluation">
              <div className="history-tabs" onKeyDown={workspaceTabKeys} role="tablist" aria-label="Game details"><button type="button" role="tab" id="moves-tab" aria-selected={detailsTab==='moves'} aria-controls="moves-content" onClick={()=>setDetailsTab('moves')}>Move history</button><button type="button" role="tab" id="evaluation-tab" aria-selected={detailsTab==='evaluation'} aria-controls="evaluation-content" onClick={()=>setDetailsTab('evaluation')}>Evaluation</button></div>
              <div className="history-content" id="moves-content" role="tabpanel" aria-labelledby="moves-tab" hidden={detailsTab!=='moves'}><MoveHistory navigation={false} heading={false} moves={historyMoves} annotations={annotations} books={books} viewedPly={branch?.cursor??viewedPly} onNavigate={branch?navigateAnalysis:navigate}/></div>
              <div className="history-content" id="evaluation-content" role="tabpanel" aria-labelledby="evaluation-tab" hidden={detailsTab!=='evaluation'}>{detailsTab==='evaluation'&&<EvaluationHistory moves={historyMoves} ply={branch?.cursor??viewedPly} observations={analysis.observations} assessments={analysis.assessments} onNavigate={branch?navigateAnalysis:navigate}/>}</div>
              <div className="history-footer"><button type="button" className="export-game" disabled={!game?.moves.length} onClick={setupProps.onExport}><span aria-hidden="true">↓</span> Export PGN</button><small>Standard notation</small></div>
            </section>
          </div>
        </div>
      </div>
    </main>
    {saveError && <p className="error-notice" role="alert">Browser saving unavailable · this game will not survive a reload.</p>}
    <Modal closeButton open={settingsOpen} title="Settings" onClose={() => setSettingsOpen(false)}>
      {settingsOpen && <><GameSetup {...setupProps}/>{!practiceGame && <button className="text-button" type="button" onClick={browseGames}>Browse games</button>}</>}
    </Modal>
    <Modal closeButton open={gamesOpen} title="Browse games" className="game-browser-dialog" onClose={()=>setGamesOpen(false)}>
      <GameBrowser book={bookData} onStudy={studyBrowserGame}/>
    </Modal>
    <Modal open={restartOpen} title="Start a new game?" onClose={() => setRestartOpen(false)}>
      <p>The current game will be saved in this browser for later analysis.</p>
      {archiveError && <p className="error-notice" role="alert">{archiveError}</p>}
      <div className="modal-actions"><button className="secondary-button" onClick={() => setRestartOpen(false)}>Keep playing</button><button className="primary-button" onClick={replaceGame}>New game</button></div>
    </Modal>
    <Modal open={!!promotion} title="Choose your promotion" onClose={() => setPromotion(null)}>
      <p>Your pawn has reached the last rank. What should it become?</p>
      <div className="promotion-options">{(['q', 'r', 'b', 'n'] as const).map(type => <button key={type} onClick={() => { if (promotion) move(promotion.from, promotion.to, type); }}><Piece type={type} color={branch ? chess.turn() : human} /><span>{{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[type]}</span></button>)}</div>
      <button className="text-button" onClick={() => setPromotion(null)}>Cancel move</button>
    </Modal>
  </div></PieceStyleContext.Provider>;
}
