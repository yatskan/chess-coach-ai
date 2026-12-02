# Coach behavior — 2026-11-16

The runtime coach currently uses reviewed teaching notes and verified move/engine facts. It is not an unrestricted conversational LLM. The local coding builder remains a different role.

Light addresses the learner's moves only. It does not interrupt for ordinary best moves or minor inaccuracies. For each learner Mistake, Blunder or Miss with a supported cause, the first comment is one concise causal sentence; it does not reveal the exact answering move. Score-only evidence does not produce a completed automatic explanation. Critical positive choices and opening departures are spaced by at least six plies (three full moves). An opening departure is discussed at most once per game transcript, and only after a move assessment is available, so an early book message cannot accidentally disclose a mistake's solution. Departure from the finite dataset is not proof of novelty or bad play. Manual questions still work in None and Light; Heavy covers both players and every move.

These are reviewable UX choices, not researched universal teaching thresholds. They supersede the busier initial Light policy. The current timeline is rebuilt from available evidence and selected history; it does not generate background messages for moves beyond the viewed position.

Error hints precede solutions. Coach error handling excludes best-star and exceptional-positive badges. Engine lines and alternatives for a graded error are revealed only when explicitly requested. Encouragement is tied to a verified critical choice, not a routine best star. User/opponent perspective is passed explicitly.

## Readability and opening notes

Coach text is rendered as escaped React text. Standalone squares, SAN, castling and annotation symbols get a cyan accent with adequate contrast on the charcoal panel; move numbers, English and ECO codes are left alone. Codes remain available in source book tooltips, while coach explanations use opening names.

Eight initial teaching notes cover Open Game, King's Knight, Italian, Ruy Lopez, French, Caro-Kann, Sicilian and Queen's Gambit. They are original short explanations, not copied course text. Exact legal position anchors select the family (including transpositions). Every example is replayed with chess.js; the note identifies a typical example, not a claim that these are the most popular moves or a continuation from the user's current position. Later deviations retain historical framing: “Your opening began as…”. Uncovered openings get the actual recorded route and basic development/center/king-safety guidance, rather than invented specialist plans. Opening coverage still needs expansion and teaching evaluation.

Primary references inspected for facts and example lines:

- https://www.chess.com/openings/Italian-Game — kingside development, f7 and central play.
- https://www.chess.com/openings/Ruy-Lopez-Opening — pressure on the c6 defender, central struggle and the a6/Ba4/Nf6/O-O line.
- https://www.chess.com/openings/French-Defense — e6/d5, pawn chain and central breaks.
- https://www.chess.com/openings/Caro-Kann-Defense — c6/d5 and light-squared bishop development.
- https://www.chess.com/openings/Sicilian-Defense — c5, asymmetry and Open Sicilian examples.
- https://www.chess.com/openings/Queens-Gambit — c4 challenges d5 and central pawn exchanges.
- https://www.chess.com/openings/Kings-Pawn-Opening — e4, development and related opening families.

The public https://www.chessreps.com/ and its https://www.chessreps.com/compare/chessreps-vs-chessiverse page were inspected as product references. Their stated approach emphasizes playing a line and adding a teaching note when a position warrants one. No proprietary course content, private endpoints, account, subscription or assets were copied or connected. This is an inspection of public material, not a test of its full paid teaching experience.


## Follow-up targets and demonstrations

Questions freeze a validated legal path when submitted. Explicit numbered SAN takes priority over displayed/latest moves; unique SAN and learner/opponent references are resolved, and ambiguity requests a move number. The analyst can prioritize an older referenced prefix without silently changing the board. Branch questions use the explored path, with neutral White/Black descriptions in source games rather than calling a source player's move the learner's move.

Show me uses structured reviewed moves or legal engine PVs. Hint demonstrations show only the played move; best continuations require an explicit solution request. “Don’t show the solution” and “just a hint” remain hint requests even though they mention an answer. The lighter board, navigation, editable Analyze and temporary saved lines are isolated from the actual game. Live play pauses during exploration and resumes only after return. Related-game offers are sourced, finite local matches with explicit exact/structural relations; a similar structure is never proof that a tactic transfers.


Latest refinement: Show me displays and focuses a dedicated guide immediately, independent of automatic involvement. The overview and selected-step narration track the demonstrated board. A hint starts with an explicit “before the target move” introduction, not the previous opponent’s move. New replies and guide navigation receive their own scroll focus; asynchronous grading does not displace the demonstration. Analyze is in Game Setup (mobile settings closes on entry); similar games are conversation capabilities, not a board-side button. Desktop has one side move list, while mobile retains its compact analysis list.

## Concrete tactical reasons and explicit consequences

The latest correction replaces the generic error checklist with rule-derived facts from the matched completed assessment. Inspect the actual played-root PV, validate every retained UCI move, and derive quiet attacks, retreat/defender changes, absolute pins, captures, checks and material changes. No invented moves, forced-retreat claims or unsupported sacrifice/brilliance labels. An illustrative line may differ across search depths and is not proof that every defense loses the same material. Say when a reliable reason has not been established.

A manual reason request about the computer’s error may reveal its consequences. For the learner’s own error, start with a concrete hint and offer Show the continuation. Explicit no-spoiler wording overrides reveal intent. The guide stores the target assessment and human color, rather than interpreting the current side to move as the learner. Source study uses neutral White/Black. Consequence guides start immediately after the mistake, show a legal next-move arrow and explain each relevant event. Hint guides highlight targets but never draw the solution arrow. Return restores the actual game unchanged.

## Full-line demonstration refinement

Show me is now an explicit request to see the available main variation. Own-error chat/automatic comments can still offer a hint first, but opening the demonstration expands it to the legal consequence line unless the user explicitly requested hints only. Hint-only guides retain a deliberate continuation reveal. Guide Next/Back and every displayed variation move operate on the same structured path; prose references only link when they match that path unambiguously. The original supplied horizon sets the target length, with terminal positions ending sooner. After the established root move, build the continuation from fresh completed depth-20 searches at each exact history. Publish only checked prefixes, never the original raw PV tail. Show progress or an explicit retry on failure. Cache completed checked lines for the session. Original root comparison scores stay separate from the newly built continuation facts. Return to game is labeled directly. Identical hint overview/current-step text appears once.

Navigation controls precede the explanation and remain visible inside the bounded coach scroll area. A full available main line is an illustrative engine continuation, not a guarantee of optimal replies through game end. The actual game/history/save remain unchanged while selecting any demonstrated ply.

## Challenge a grade against a small endpoint advantage

Treat “why was this bad if the line only ends with a slight advantage?” as an assessment discussion before considering a bare evaluation request. The answer needs the immutable target assessment: stronger move versus played move from the original root, plus the verified positional differences. A mistake measures the opportunity lost relative to that alternative; it is not a claim that the game is now decisively lost or that an equal capture/recapture lost a piece. Quote a selected endpoint evaluation only when its exact path/key/FEN match, and identify which line it belongs to. Preserve that selected path with the question even if the board later changes. Explain score signs only on an explicit request for their meaning.

Guide prose references and variation moves are attached to validated line IDs and original ply indices. Number alternative moves at the fork to avoid binding the same SAN to a different later position. The tree shares common trunks and retains siblings; the selected line governs its board, step narration, highlights and evaluation. The original lesson comparison remains available when asking about the move while on its sibling alternative. Editing clears stale guided references, and returning to the game preserves its actual history/save.

## Concise default guide

Give the verified main idea in a short summary before the line. Keep the original full explanation behind More detail, including linked references and score comparisons. Do not foreground a distant endpoint capture as the reason for an earlier mistake, or fill the default view with a repeated PV list already available in the variation tree. A verified pin can be described as a board feature without claiming it proves an otherwise unsupported tactical cause. Detailed evidence and contextual assessment follow-ups remain available when asked.

Move navigation should preserve the learner's reading position. Focus a guide on opening it and a new reply on asking for it; do not refocus the guide for every step or sibling branch selection.


## Withdraw refuted recommendations

When a learner challenges a move the coach offered, prioritize that ownership over a generic grading explanation. Reanalyze the exact source position, then explicitly withdraw the recommendation if the fresh matched assessment refutes it. Give the corrected first choice and its comparison. Retain the original source path privately for resolving disputes, including old unopened tail moves, while rendering only checked current continuations. Corrective nested examples preserve that ownership. A finite search remains revisable; legal replay alone never establishes that a recommended move is sound.

## Pawn exchanges and relative pins

A developing move can be weaker because it misses a better exchange, without losing material in the main continuation. For the verified exchange motif, derive the queen pin, legal exposed-queen capture, queen recapture/development tempo and alternative development facts from the actual positions. Explain which side gets to develop against the opposing queen. Hints identify the pinned piece and protected queen without revealing the solution. Do not confuse a relative queen pin with an illegal move under an absolute king pin.

At the assessed move, Show me repeats the causal lesson instead of unqualified development praise, including while longer checks are pending. A labelled unsafe-recapture illustration demonstrates the consequence of breaking the relative pin; it is not a recommendation and is never silently rewritten by the continuation builder. Recommended comparison lines retain independent per-position engine checks. Guided More detail adds explanatory facts and the original comparison without duplicating the PV/tree. This motif expands the structured coach's coverage but does not establish a complete explanation for arbitrary engine grades.

## A cause before an invitation

The shared error path uses a one-line verified consequence, not a score paraphrase or an invitation to compare. Material-loss facts close the capture/recapture sequence and track the actual piece. Checking forks identify both threats; missed recaptures identify the new defender. The generic score-drop/no-explanation sentence is removed. A missing cause withholds the automatic message without changing the independent board grade. A requested unsupported explanation uses an unavailable status rather than conversational filler. Ordinary why questions use the same brief cause; an explicit hint request may still receive a focused question. No new runtime LLM is connected. The supplied Nb5 PGN now identifies the exact position: the first sentence explains the missed recovery of d4 and Black securing the extra pawn with another pawn; details identify the e5 defender and the late queen-recapture problem.

## Analyze means the current position — 2026-11-18

Free Analyze starts with whose turn it actually is, concrete board features and focused exploration questions. It does not run last-move praise as its introductory answer. Retain learner color across free analysis, candidate moves and saved lines; use neutral White/Black for source games. Manual Analyze remains available when automatic coaching is None.

Question buttons address actual pins, advanced pawns, attacks or checks. Replies focus on that topic and can assess a legal proposed move without playing it. Root-matched candidates explain legal attacks, support, unpinning, development, central pawn play or escapes when those facts are established. Try advances the separate branch one move; fresh analysis supplies the next side's replies. Compare alternatives through the saved lines or return to the original analysis root. Actual game storage never changes during this study.

The same concrete-first standard applies to automatic initial remarks, including strong moves. A label or an advantage gap alone is not an explanation. Add a focused question tied to the verified cause/position; do not use the former generic critical-choice or threats-and-protection prompts. Teaching coverage remains bounded by the implemented board facts and separately searched evidence.

## Hint-first selected-position coaching — 2026-11-18

This refinement supersedes automatic candidate display and the pawn-topic auto-proposal above. Analyze separates learning from answer disclosure. Its default brief contains only turn context, a qualitative board-grounded hint and question buttons. Engine candidates, SAN/UCI answers and candidate scores are omitted from the concealed brief, not merely hidden with CSS. Another hint advances a bounded qualitative progression. Show candidate moves reveals the legal suggestions without their numbers; Show evaluations is a separate deliberate action. Hide answers and explicit hints-only questions conceal them again. The independent board evaluation setting remains unchanged. A direct factual question about the current evaluation still answers that requested score without revealing candidate moves; an explicit opening question retains the reviewed opening explanation.

The structural lesson detects a last-moved piece supported by a pawn which also supports another pawn. First direct attention to that defender's workload. A deeper doubled-pawn/central-lever hint requires matching-history/FEN, depth >=16, a legal whole source line, an equal-value capture and that defender's recapture, actual changed pawn support and the following legal pawn attack. This is a possible engine-supported continuation, not proof that every reply is forced or that supporting two pieces alone is a tactical overload. No fixed PGN, opening name or SAN selects the lesson. Other bounded lessons cover queen pins, supported central pawns, development/central coordination and check. Coverage is still limited; no unrestricted runtime language model was connected.

Topic questions no longer silently choose a legal pawn challenge as the learner's proposed move. Manual position explanations, ordinary why questions and hints in free analysis use the same disclosure policy, including questions about the opponent's previous move. Explicit user-named prospective SAN remains a proposal, with its own assessment; it does not reveal competing answers. White/Black last-move references take their actual side rather than falling back to the learner's last move. Named historical questions keep the original path. Chat records freeze their disclosure context, so revealing a later position does not rewrite old hints into spoilers.

Disclosure is keyed to the complete legal path and reset on new free analysis, converting a guide to free analysis, or resetting to the analysis root. Deliberate move exploration can carry its disclosure state forward along legal replies. Viewing an unrelated earlier path does not inherit a later answer. Candidate application still checks full key/FEN, and the actual game/save/PGN remains untouched.

## Attempt, feedback, and the next learning step — 2026-11-18

Analyze now records the learner's trial with its exact before/after path, lesson root, solving side and prior hint level. The solving side is the side selected for the practice game; the analysis-root turn does not change it. Opponent replies are tests for that learner, not new learner attempts. A fresh board/proposal/candidate move by the solving side creates a new attempt. The feedback remains attached while trying the other side's replies. Reviewing another path does not retarget old feedback; new analysis/root reset clears it.

Feedback requires the existing qualified full-history/FEN/mover/depth comparison plus legal best/played source lines. Pending and unavailable evidence do not produce congratulations. Existing annotation policy separates refinements/errors from sound moves; an ungraded close alternative is accepted without claiming it found the same strategic motif or was the unique best move. Own chosen SAN is now known, but future learner moves and comparative scores remain concealed. The global board evaluation preference is unchanged. This is finite engine evidence, not a guarantee of optimal play.

A correct structural exchange gets its actual pawn-structure explanation and a question about the recapture. After the real recapture, the same lesson describes the displaced defender/doubled pawns and asks how to challenge the new pawn. A played pawn lever receives that specific explanation. These events are derived from legal moves and matched original-root evidence, not from a hardcoded PGN. Different replies do not inherit an unplayed recapture as an actual board fact. Other supported move purposes and tactical causes retain their existing bounded coverage.

A weak attempt uses a verified causal lead when available and a more focused qualitative hint; otherwise it directs attention to the supported lesson features without substituting score-drop prose. Another hint/Try another move restore the exact pre-trial board, retain the old line and conceal answers. The completed structural lesson survives this retry. Explore replies reveals fresh current-root candidate moves without scores; numbers still require a separate request. Only a legal candidate is applied, one move at a time; no unchecked PV tail is promoted to a recommended line.

Common follow-ups about the trial use frozen attempt and viewed-path context. Explicit prospective SAN and named historical move/side references keep their existing scope; ordinary opening/evaluation requests remain factual questions. A new attempt receives feedback focus once; stepping/reply exploration does not repeatedly reset scroll. Runtime coaching is still the reviewed structured system, not an unrestricted conversational LLM.

## One fixed learner and connected variations — 2026-11-18

This supersedes the prior analysis-root-side rule and one-ply candidate trial workflow. The learner in a practice game is always GameSession.human, carried into every exploration as learner/perspective. Turn changes, opening Analyze after the learner's actual move, history review, opponent replies and branch selection do not change who is being coached. Only moves by that fixed side create a new learner attempt. Opponent choices are labelled as replies to examine/prepare for. The coach header keeps the chosen color visible; position text and questions relate replies to the learner's plan and next response. Source games retain neutral authorship/actual-game descriptions.

Initial hints and candidate-score disclosure remain unchanged. Explore variations or a candidate/proposal line is an explicit request to reveal a connected continuation for both colors. Start with up to two legal first choices from the exact selected root; each branch initially spans six plies unless the game ends sooner. After the chosen first move, every displayed further move comes from a fresh depth-20 search at that node with the existing 12-second budget. No raw PV tail is published. Progress, deliberate retry, cancellation and per-node evidence reuse follow the existing checked-continuation policy.

Back/Next, keyboard arrows and every variation move navigate the exact legal branch. Continue line extends the selected checked branch by another six plies, repeatedly until a terminal position; the initial batch is not a hard exploration limit. Clicking another branch retains siblings. A manual move at a selected point creates a retained alternative, stops stale work and can itself be continued. Closing the study, resetting or retrying retains checked lines as session variations and restores the requested hint/pre-trial root. The actual game/save/PGN is never replaced.

The current step's explanation and variation controls stay together while scrolling the tree, and the learner label remains outside the scrolling transcript. Generated future moves are described conditionally within a variation, rather than as choices the learner already made in the actual game. Ordinary questions during a line target the selected position; explicitly named historical/prospective moves retain their targets. Strategic explanation coverage remains the existing reviewed structured system, not unrestricted conversational understanding.

## Opening discussion instead of a reflex exercise — 2026-11-20

In a supported opening position, start with its actual opening/move order and relevant board facts. Offer topic questions about both sides' plans, possible setups and tactical watchpoints. Keep the learner's chosen side first. A routine sound move has no corrective Try another move action. Error/refinement feedback retains guidance and retry. The explicit request for candidates still works during an opening discussion, without adding a generic variation button to every success.

The Queen's Gambit lesson distinguishes the Marshall move order (...Nf6 before ...e6), the usual ...e6 center, a prospective Catalan through g3/Bg2, an actual Catalan setup, and an early ...c5 with the e-pawn still on e7. That last move attacks d4; it alone does not establish the standard Tarrasch. Explain the central exchanges and recapture choices before naming a more specific transposition. Only exact published endpoint matches supply specific Tarrasch/Semi-Tarrasch names. Do not inherit a future variation's name from a source line that merely passes through the current position.

Select a topic before offering its specific study action. Reviewed setup/recapture examples are legal illustrative choices, not engine-certified forced best play. Label that distinction; then search the subsequent continuation freshly at every node using the existing continuation checker. Topic studies retain both recapture branches where relevant and restore the original game/analysis root. Tactical warnings should describe established board facts; an unverified named trap must not be asserted.

Question routing uses the current opening position rather than silently targeting the learner's older move. Explicit historical/prospective questions keep their own scope. Serious supported error feedback retains priority over an opening lesson; book recognition never overrides engine grading. Reviewed Queen's Gambit/Catalan plans supplement the existing finite opening lessons. This remains bounded structured coaching, not general conversational understanding.

## A short position story, then one question — 2026-11-20

This supersedes repeated chosen-color headers and the initial row of topic-question buttons. Retain learner ownership in state and the direction of advice; greet the learner naturally. Analyze begins a discussion of the selected board, not a retroactive attempt/grade of the preceding actual game move. Subsequent learner trials retain their existing feedback workflow.

An exact published opening endpoint in the actual early history remains useful historical context after a departure. Say “This began as …”; do not turn that retained name into a claim that the current move is book. Keep ordinary reference routes and a demonstrable example in a closed Opening background section. Scandinavian teaching now includes ...Qxd5 followed by developing against the queen, ...Nf6 preparing a recapture, and the ...c6 gambit's pawn-for-development idea. Sources are [Chess.com's Scandinavian explanation](https://www.chess.com/openings/Scandinavian-Defense), its [Blackburne-Kloosterboer identity](https://www.chess.com/openings/Scandinavian-Defense-Blackburne-Kloosterboer-Gambit), and the pinned Lichess records.

Historical missed-recovery teaching checks an actually available legal pawn capture and the real subsequent capture/recapture in this history. It may describe those observed facts before analysis completes. It calls the earlier choice an important slip only when its matched full-history/FEN/depth comparison establishes an error and the searched alternative makes that recovery. Do not substitute a net capture claim measured after the mistake: the issue can be a pawn Black failed to recover. A later reasonable developing move must not be blamed for an advantage inherited from earlier play.

The default brief has one qualitative question, a hint button and a secondary candidate-reveal action. Deduplicate repeated hint levels. Extra-pawn development guidance requires matching non-pawn piece counts, counts the actual pawns, identifies home bishops and their blocking central pawn, then progresses from consolidation to opening that bishop's diagonal. It does not claim a forced attack or expose candidate SAN/scores. Other supported pin/structure/check lessons retain their evidence gates. A hint that has reached its supported endpoint stays visible but disabled, with an invitation to try an idea or ask about it.

After candidate disclosure, remove the repeated introductory story/question and focus on the small choice list. Hide score/conceal controls under Analysis options; scores still need explicit permission. Keep opening background and larger topic collections closed until requested. A reference study can start from an earlier opening anchor, but Back to opening restores its stored original selected path, not that earlier anchor. These changes expand reviewed structured explanation; an unrestricted conversational model is still not connected.


## Proposal discussion and distinct studies — 2026-11-23

This supersedes separate score disclosure in candidate study, the Analysis options menu, a three-full-move initial horizon and the Back to hints label. Hint-first entry remains. A candidate request reveals the study, evaluations and annotated connected lines together. Start with twelve plies (six full moves) unless terminal; Continue line adds twelve. Keep every further move backed by a fresh full-strength depth-20 search at that exact history/FEN, with progress, terminal stopping and deliberate retry. Scores remain White-perspective finite-search estimates, never forced-result guarantees.

Parse multiple prospective moves, including explicit origin/destination pawn notation, against the selected legal board. Do not search unplayed proposals in recorded history. Explain illegal captures; use the focused target to offer possible legal corrections, never silently rewrite or play them. Queue each legal proposal for a matching depth-20 root/restricted comparison, including upgrades from earlier shallower evidence. A sound alternative is acceptable. Give the supported tactical cause/purpose rather than the rejected score-drop boilerplate. Show checking/unavailable with a deliberate retry while evidence is incomplete.

Candidate and opening study each have a separate session conversation key. The root thread stays hidden in study and returns with Back to analysis. Pending studies also have isolated chat. Preserve the actual game/save and the exact original analysis snapshot, including a selected nonterminal cursor. Label generated candidates and manual hypothetical branches “Let’s look at …”; do not attribute them as the learner's actual choices. Candidate questions use the chosen root/line and selected node; explicit historical questions keep their target. Candidate controls and return navigation stay together while the annotated list scrolls.

Opening background links every displayed move to its verified legal position. Study from move one opens the initial board and named routes, including the actual played route where available. Explain critical choices and plans; source identities are exact endpoint matches rather than inherited future names. Scandinavian routes cover queen recapture/queen retreats, knight development and the pawn gambit. Reviewed history is provided for Scandinavian, Italian and Ruy Lopez; don't fabricate history for uncovered families. Opening routes are authored reviewed illustrations plus pinned CC0 source lines, not popularity-ranked theory or engine-certified forced sequences. Follow-up questions about the route's moves/history use that study context. Back to analysis restores its original board and thread.

Per-move commentary describes checked captures/recaptures, development, central control, structural changes and supported tactical motifs. It does not establish comprehensive strategic causality or substitute for a reviewed conversational model. Runtime coaching remains finite and structured; no general-purpose runtime LLM was added.

Reviewed references: [Scandinavian](https://www.chess.com/openings/Scandinavian-Defense), [Blackburne-Kloosterboer identity](https://www.chess.com/openings/Scandinavian-Defense-Blackburne-Kloosterboer-Gambit), [Italian](https://www.chess.com/openings/Italian-Game), [Ruy Lopez](https://www.chess.com/openings/Ruy-Lopez-Opening), plus the pinned Lichess CC0 endpoint records. Original teaching notes paraphrase facts rather than reproduce course material.


## Fuller opening courses and source-game lessons — 2026-11-23

Use “Let’s take a closer look at the opening” and a family-specific Learn more action. Explain an actual named gambit as a tradeoff, with plans for both colors and concrete cautions; neither its name nor a later mistake establishes that the gambit itself is bad. History and reference sources appear at move zero. An original knight icon follows the app’s existing piece system.

The nine reviewed families contain 33 selected routes instead of alphabetically selected obscure gambits. All have a matched real-game snapshot. Opening references show five full moves initially, expand to ten, and add ten more per explicit further request until the recorded line ends. They are source-game illustrations, not popularity-ranked theory, raw PV-tail recommendations or guarantees of best play. Legal transpositions require the same position, side, castling and en-passant rights. Explain each selected move, the two sides’ plans and the relevant risks. Hypothetical strong defenses are distinguished from actual recorded game moves; do not publish an unchecked PV tail as a freshly verified continuation.

A source game gets an exclusive coach view and a new conversation identity. Its opening parent snapshot preserves route, cursor, expanded line and prior chat. Direct return to the main analysis uses the original study-return snapshot. Return actions stay outside the scrolling transcript. Opening/game chat must not hide the originating Show me button in older demonstrations that use it to close. Source-game questions use neutral White/Black authorship. The real game/save remains unchanged.

Larger matched evaluation losses get more attention only with a supported cause. The 1.2-pawn attention rule applies to automatic Light interruptions; selected graded inaccuracies do not need to cross that additional threshold to receive a causal explanation. This does not change the move-grade policy. Existing WDL-chance annotation thresholds remain authoritative. Evidence must match the complete history, before/after FENs, actual move and equal root/restricted depths. Current-position analysis requests a depth-20 comparison. A central-exchange detector describes a possible pawn recapture controlling a home knight’s natural development square, only when both the checked sequence and the stronger knight-development alternative support that geometry. Larger losses can add qualified material/checking details. Do not infer a permanently won pawn or blame an earlier inherited advantage on the latest move.

Public example snapshots include independently checked depth-20 assessments at selected review points. Provider comments/evaluations are removed; numeric provider changes were only search priorities. Cache admission revalidates history/FEN/depth and never seeds another game. Display reviewed learning moments with an established explanation, rather than advertise every numerical swing as an explained lesson. Authored notes bind to their qualified public comparisons: the gambit-game bishop/queen battery against g2 and the three Leko–Morozevich strategic lessons. Coverage of arbitrary strategic mistakes remains incomplete; runtime is still structured coaching.


## Opening context, branch introductions and focus — 2026-11-23

The latest feedback supersedes the separate “Let’s take a closer look at the opening” disclosure. Put the recognized gambit/variation explanation once near the start of the position discussion. Keep the knight on the family-specific Learn more action and indent its child routes. General opening history belongs only to the main route; alternate branches get their own reviewed context and source-game reference, including when the learner asks about history in chat. Do not fabricate an origin story to fill this view.

Move selection and DOM keyboard focus are separate states. After a handled history-arrow event from a move list, transfer focus to the new aria-current move after React renders, preserving scroll. The previous clicked move must not remain focus-visible. Retain input/select/dialog/modifier guards and native keyboard behavior. The Variation selector uses a thin contained focus border with no outer lines across the label. Expansion/source-game buttons share compact typography, border/radius and transparent resting fill. These changes do not alter chess analysis, source records or grade policy.


## Grade and explanation consistency — 2026-11-23

An engine-graded error cannot fall back to generic praise of development, attacks or queen activity. Shared move explanations prioritize a reviewed cause or supported tactical/structural consequence. If neither exists, the study marks the explanation as incomplete and names the matched stronger alternative without pretending to explain causality. Source-game chat, opening-route commentary and candidate notes follow the same rule; automatic unsupported score-only coaching remains silent.

Original source-game notes require the same complete history, qualified comparison and recommended first move as their reviewed evidence. Check ordinary purpose and actual drawback separately: a move may develop a piece yet waste a central opportunity, or attack a bishop yet miss a defensive queen trade. Distinguish illustrative best-defense lines from the actual recorded game and do not claim every illustrated reply is forced. A contiguous exchange is counted from before its first capture through its last recapture, preventing a final recapture from manufacturing a material win.


## Historical sequences and alternative first choices — 2026-11-24

Explicit played-line references override a generic what-about proposal cue. Replay the requested SAN sequence at its historical start, validate move numbers/colors, and assess successive moves at successive roots. Do not report a recorded move as illegal merely because it cannot be replayed from the final board. Missing or repeated sequences require a historical clarification, not a fabricated move or silent target rewrite. Hypothetical if/suppose/could-have requests remain prospective.

When a checked guide chooses another reply, compare both from one qualified observation where available. Explain close alternatives and the finite-search meaning of a best star. Do not erase or defend a contradictory recommendation with a generic score story. No unique-best claim follows from a small candidate-order change.

Before saying a capture wins material, check legal recaptures as well as the selected PV. A PV can postpone a recapture for activity. If a queen can recapture the pawn, a possible home-knight development attacking it can illustrate the time cost; this is conditional, not a forced loss of material. Mate and checking-fork causes retain precedence. The learner’s own initial hint must still conceal the exact development move until asked for the line.


## Missed pawn recovery through an even trade

A move can be worse because it declines a pawn recovery and allows the opponent to preserve a pawn lead through an even exchange. Only describe this when matched engine evidence and legal replay establish the missed recovery, the identity of the escaping pawn, its capture/recapture, the prior pawn-count difference and the unchanged balance after that trade. A checking capture supplies a forcing tempo; a recapture that develops a piece can still fail to erase the original pawn deficit. Keep automatic feedback/hints free of the exact solution; an explicit explanation of the opponent's error can reveal the exchange. More detail adds the checking tempo and earlier recovery opportunity. Never describe this as gaining another pawn during the even exchange.


## Prepared forks and shared causal coverage

Look beyond the first reply for a supported tactic. A quiet approach can set up a checking fork that wins material after a king move, or induces an expensive capture of the checker. Validate both attacks, the identities of the threatened/captured pieces, the exchanges and any claimed pawn support or alternative defence. Initial feedback names the tactical danger without revealing the approach; an explicit opponent-error explanation may show it. More detail explains support and defensive choices, while step commentary follows the displayed branch. Reuse the same supported structural/tactical causes for automatic notes, manual why answers and demonstrations. Keep a verified original-root answer available during future-move checking; failed checks remain explicit. Do not manufacture a causal story from a score change when no supported cause exists.


## Planning in the selected position

Treat requests for plans, strategy, priorities and improving coordination as questions about the submitted board. Keep the position label, answer and exploration root together; an older conversation must not silently choose a different move. Initial plans can state verified material differences, piece coordination and relevant pawn cover, then ask a focused question. Require matched engine evidence for a candidate-derived idea and legal geometry for every named piece/square. Conceal candidate destinations and scores until requested. An explicit candidate can explain both moving a blocker and uncovering another piece's attack. Preserve explicit historical references, the learner's colour and the actual game when exploring continuations.


## Explain costs and continue corrected questions

An attack is the start of an explanation. When checked evidence shows a central advance chasing a knight home, explain the development time and space conceded; when an exchange restores material, identify the remaining positional advantage accurately. Compare the stronger move's concrete counterplay. Distinguish a legal counter-threat illustration from a recommended continuation and keep it separate from freshly checked engine lines.

A clear correction such as “I meant…” should continue the preceding why/hint request using the newly validated move reference. Keep the submitted words unchanged in the transcript. A repeated same-position why request can elaborate on the causal facts rather than replay the same one-line attack description. Keep hints concealed when requested, preserve explicit move-number validation, scope history by game/study and restore the actual game unchanged after demonstrations.

## Opponent blunders during play

Show a confirmed opponent blunder and a Hint button even when the coach has no supported cause. Give a verified clue when possible and state the limitation when evidence is thin. Reveal the supported cause first and the legal engine suggestion only when the learner requests it. Treat a live why question as a hint and offer See move on the move card. Label an explicit historical study Review the continuation. Chat can give a narrower clue while keeping the candidate concealed. Once the learner moves, end the pre-move controls and attach feedback to the learner’s move. Compare it against the matched engine search for that decision. Where pawn support is the idea, check the legal captures and recaptures on the contested square so that adding a defender does not automatically count as holding the pawn.

For a checking sacrifice, identify the accepted sacrifice, the king’s displacement, the next check and the same piece’s later queen attack and capture. Account for the sacrificed piece and any immediate recapture before describing a gain. Present the resulting line as conditional on acceptance.

See move opens a separate guide with a chess explanation and a replayable line. Show the matched first reply, then check later moves from each position. When the search supplies a second legal candidate, the guide initially explores one alternative per side and can extend the selected line or open the position for other replies. A standalone continuation question follows the selected variation and waits for its next checked move. Returning to play restores the actual game.
