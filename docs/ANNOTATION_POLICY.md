# Evaluation and move annotations — policy v8

This retains the researched severity curve and changes category notation to the user-approved Chess.com meanings, with a separate conservative Miss detector and uniform circular board badges. Details and source links are in [ANNOTATION_RESEARCH.md](ANNOTATION_RESEARCH.md).

## Engine and evidence

Full-network Stockfish 19, pinned package `stockfish@19.0.1`, runs independently of the opponent at full skill with no Elo weakening, MultiPV 2, 32 MB hash and UCI_ShowWDL enabled. Search targets depth 16 with a four-second cap. Grade only exact completed scores at depth 16 or higher. Every reported variation is checked with chess.js, and full legal history/FEN plus game identity gate result acceptance.

For a played move, compare the engine's best candidate and the played candidate **from the same original position at equal completed depth**. Reuse a matching completed root MultiPV candidate when present; otherwise search the played candidate with a root restriction. A move already identified as best has zero loss. Missing or inconsistent evidence stays blank. Prioritize the selected/question path and the current move, then backfill the recent six plies. Previously queued reviews continue across move advances and resume after exploration pauses. Ordinarily publish the comparison before a newly searched post-move evaluation; terminal library scores can appear immediately. Pending/unavailable states for recent moves are explicit, and unavailable comparisons can be retried. Earlier completed evidence remains cached in memory.

Games opened from Browse games also review the recorded main line in the same queue. Requested positions take priority over the next background move. PGN variations use local engine grades when visited. The recorded move list displays the standard badges and book icons. A dotted underline identifies distinct punctuation or a standard quality NAG from the PGN. Selecting a move in the recorded notation opens its position and available explanation. Retrying a review reuses completed grades in the open study. The app stores evidence in memory for that study.

## Bar and severity curve

White-perspective centipawns `cp` are clamped to ±1000 for the published Lichess-style display curve:

`WinPercent(cp) = 100 / (1 + exp(-0.00368208 × cp))`

The bar uses this curve, **not Stockfish's self-play WDL**. Zero fills 50%; +1.6 fills approximately 64.3%; −1.6 fills approximately 35.7%. The numeric engine score itself is unchanged. White's segment follows White's end of the board, including when the human is Black. Mate retains explicit winner/distance and fills the corresponding end completely. While updating, dim the previous geometry and show an ellipsis; errors show a dash, never invented equality.

For ordinary cp scores, compute winning-chance loss from the mover's perspective using the same curve. The researched Lichess severity deltas are on a −1..+1 scale, so they correspond to these 0–100 percentage-point losses:

| Badge | Category | Winning-chance loss |
| --- | --- | --- |
| `??` | Blunder | At least 15 points |
| `?` | Mistake | At least 10 and below 15 points |
| `×` | Miss | Misses a forced mate found by the independent root search (current supported subset) |
| `?!` | Inaccuracy | At least 5 and below 10 points |
| `!!` | Brilliant move | Verified piece sacrifice in a competitive position or to force mate |
| `!` | Great move | Only move preserving a clear win or avoiding a loss, or a substantial improvement over the next choice |
| `★` (green) | Best move | First engine candidate, verified at the same root/depth/history gates |
| no mark | Ordinary/unclassified | Below 5 points without being first choice, or insufficient evidence |

Example: from a best evaluation of 0.0 to a played-candidate evaluation of −1.6 for White, the loss is about 14.3 points: **mistake `?`, not blunder `??`**. Black uses the inverted perspective. The × icon now means Miss, not Mistake. None of these display marks modify SAN/PGN or the actual game.

## Mate safeguards

For newly allowing mate: if the best available prior mover-perspective cp was below −999, use inaccuracy; below −700, mistake; otherwise blunder. A root-proven winning mate that becomes an ordinary centipawn evaluation after the played move is a Miss (×), including when some advantage remains. This is distinct from worsening an ordinary position. A change to an opponent-winning mate remains a Blunder (??). Broader non-mating missed tactics are not automatically inferred from centipawn loss or a single PV. A forced win becoming a forced loss is a blunder. Remaining in a same-side mate sequence, even with a changed distance, is not a new mistake. Best candidates are not penalized by later search oscillation.

## Exceptional positive moves

**Great (`!`)** requires the played move to be Stockfish’s first choice and the next-best legal move to have a matching depth of at least 16. In mover-perspective centipawns, the first choice must score at least +180 with the runner-up at +50 or lower, or score at least −40 with the runner-up at −200 or lower. A first choice scoring at least −40 can also earn the mark when its centipawn score corresponds to at least 15 more winning-chance points than the runner-up on the same curve used above. The detector skips immediate mates, promotions and captures of pieces worth more than a pawn. Ordinary first choices keep the green star.

**Brilliant (`!!`)** takes priority over Great. The same matching search must rank the move first. In the checked principal variation, the opponent accepts by taking the moved piece on its destination, and the sacrifice costs at least two points of material through the next move unless that move is checkmate. For a non-mating line, the first choice must score at least 0 centipawns, the mover may be ahead by at most two points of material before the offer, and the next-best move must score below +220. For a mating sacrifice, the next-best move must lack a proven mate for the mover and the entire line from the sacrifice must replay to checkmate at the reported distance. This can recognize a sacrifice even when another move retains a winning advantage. A sacrifice declined in the checked line or one that offers a different piece may still receive a star.

The policy uses legal replay and engine results for both players. The `!` and `!!` badges use white symbols on blue in the move list and on the board. Desktop board circles are 20×20px. Phone badges scale with board size. [Chess.com’s public description of Great and Brilliant moves](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc)

## Book badges

Book badges use a pinned CC0 snapshot of official Lichess opening lines, validated and indexed locally. Match the **position and the actual move**, not merely a persistent opening name. Position keys ignore move counters and preserve turn, castling and legal en-passant rights. Exact position matches allow transpositions. The selected source line/ECO is available in the badge tooltip.

Coverage is finite: 3,865 named lines and 8,192 indexed position/move entries. A missing match is unknown, not proof of novelty. Recorded traps/gambits are not automatically good moves; a verified error or supported !/!! badge suppresses the book icon on that move. A best star does not: recognized book moves show the book icon instead. This supersedes the earlier star-over-book rule. The current integration has no live explorer request or account connection and sends no game data outside the app. If data cannot load, omit book badges. The annotation switch controls grade and book badges together. Original SAN, PGN and saved game state remain untouched.

## Separate unresolved work

Native target strength 1320–2500 still uses Stockfish's own UCI_Elo controls; 500–1319 remains uncalibrated effort-limited practice. Human-rating equivalence is unvalidated. The earlier phantom-piece report remains unreproduced. Open-ended conversational coaching, broader opening-note coverage, physical Android verification, full-game/archive analysis and durable engine evidence remain unfinished. These are not solved by the display/annotation/book-data changes.


## Category meanings and limits

The user explicitly chose Chess.com meanings on 2026-11-16: × Miss, ? Mistake, ?? Blunder, ?! Inaccuracy. The primary [Chess.com classification reference](https://support.chess.com/en/articles/8584089-how-does-game-review-work) distinguishes a missed opportunity from an ordinary mistake. Its public definitions do not publish an exact classifier, so our depth gates/thresholds remain documented app policies and do not claim identical Chess.com results.

!? is the traditional Interesting annotation, not the same as ?!. It has render/type support and coach text highlighting but no automatic interesting-move detector. Missing evidence never receives an invented symbol. CoachText highlights attached annotations (Nf3?, Bb5!?) and isolated annotation tokens, while leaving ordinary English question punctuation uncolored. Book-over-best priority remains in force; verified error/Miss and supported exceptional judgments override book icons.

## Borderline Blunder confirmation — refinement 2026-11-16

The reported private example changed from Blunder at depth 16 to Mistake at depth 20 under the same-root chance-loss curve. Before publishing a centipawn Blunder between 15 (inclusive) and 25 (exclusive) lost percentage points from a root below depth 20, the analyst performs one deeper original-root comparison and a matching played-candidate search. Both must complete depth 20 or better; each deeper search has a 12-second cap. Reuse an equal-depth played candidate if the deeper MultiPV already contains it. If confirmation fails or the depths differ, the comparison remains unavailable/retryable. Do not publish the shallow borderline ?? as a fallback. This additional interval/budget is an implementation safeguard, not a researched Elo calibration or proprietary-site parity claim. Clear 25+ point cp losses and mate cases retain their existing rules.
