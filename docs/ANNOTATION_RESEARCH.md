# Annotation and opening-data research — 2026-11-14

Primary sources were read before this revision. Prior Stockfish-self-play WDL thresholds and geometry are superseded; passing unit tests of those formulas did not establish useful human-facing grades.

## Numerical evaluations and bar shape

[Lichess's published accuracy model](https://lichess.org/page/accuracy) converts centipawns with a logistic curve using coefficient 0.00368208. Its [evaluation implementation](https://github.com/lichess-org/scalachess/blob/master/core/src/main/scala/eval.scala) and [client winning-chance implementation](https://github.com/lichess-org/lila/blob/master/ui/lib/src/ceval/winningChances.ts) document the normalization/clamp. This model is less steep around modest advantages than Stockfish self-play WDL. The app now derives bar fill from that cp curve; +1.6 is approximately 64.3% White fill, −1.6 approximately 35.7%, and zero 50%. Only mate saturates the bar completely. The numeric score remains the actual engine score; this changes presentation, not the engine's evaluation.

## Severity research

The current [Lichess Advice source](https://github.com/lichess-org/lila/blob/master/modules/tree/src/main/Advice.scala) has three automatic negative categories. Its chance function is on a −1 to +1 scale. Source deltas 0.1, 0.2 and 0.3 therefore represent **5, 10 and 15 percentage points** on the 0–100 display scale. Treating those constants as 10/20/30 Win% points would be a conversion error.

Our UI uses `?!` for inaccuracy, the user's requested `x` badge for mistake, and `??` for blunder. `x` is a custom display badge; standard PGN notation still uses `?` for a mistake, so we do not insert `x` into SAN or export it as a PGN move. Mate creation/loss is handled separately using the source's already-losing/still-winning safeguards. Mere mate-distance changes are not fresh blunders.

We retain the app's same-root, equal-depth best-versus-played comparison, verified legal variations, minimum depth and stale-position gates. This is an explicit adaptation, **not identical Lichess server analysis**: engine budgets, root-search strategy and future source changes can lead to different judgments. The score conversion and category boundaries are now grounded in inspected primary sources rather than invented WDL thresholds. Automatic `!`, `!?` and `!!` are withheld; the researched server classification does not establish a reliable generic brilliant/interesting-move detector. See ANNOTATION_POLICY.md for exact app behavior.

## Lichess opening connection

The current [Masters endpoint specification](https://github.com/lichess-org/api/blob/master/doc/specs/tags/openingexplorer/masters.yaml) points to `https://explorer.lichess.org/masters` and requires OAuth2 authentication. It accepts a position and/or legal UCI move sequence and returns move statistics/game references. Anonymous requests to the older `.ovh` host are not a sound integration plan. A future live connection needs user-authorized credentials kept on the host, request caching/serialization and the [official API usage guidance](https://lichess.org/page/api-tips). No account was connected, token requested/stored, or user PGN sent in this revision.

For a useful local first step, imported the official [lichess-org/chess-openings dataset](https://github.com/lichess-org/chess-openings). Its README describes published/common opening sequences and releases its factual data under CC0. The pinned revision is `3ba6b20d31b2e6125cb0e6a2e792f400717d9d39`; retained raw TSVs and provenance are in `vendor/lichess-openings/`. The build validates all 3,865 lines with chess.js and indexes 8,192 position/move entries. The ~951 KB generated JSON (including validated source continuations for coaching) is fetched only from this app's own host. It needs no account, live API, or runtime network outside the local app.

Book recognition requires an actual recorded move from the exact pre-move position, including castling/en-passant rights. This permits position-based transpositions without inventing a match from an opening name carried forward. Tooltips identify the recorded line, ECO code and Lichess source. The dataset is **not a complete theory book**, a masters-frequency database, or an engine endorsement: it also includes named traps and gambits. Missing coverage means unknown, not a proven novelty. Verified negative engine grades suppress the book icon for that move. PGN/history stay unchanged; annotation visibility also controls book badges.

## Checks and remaining limits

Regression tests cover +1.6 despite an extreme WDL tuple, both-color categories, a moderate loss receiving `x` rather than `??`, source-derived mate safeguards, actual Italian Game entries, unknown moves, transpositions, rights differences and provenance rejection. Chrome checks cover board/history book icons, visibility controls, unchanged game history and engine warnings taking priority. Broad human coaching quality, physical-device testing and the earlier unreproduced piece glitch remain separate unresolved work.
