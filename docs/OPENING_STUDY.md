# Opening lessons and example-game study

Current entry point (2026-11-24): use the single **Openings** button in the coach header. All opening exploration lives in its separate study view and scoped conversation, with **Back to game** restoring the selected game position. Per-move game commentary contains concise facts and opening identity only; inline Opening topics menus and nested study links have been removed. The study still starts before move one and retains its variations, history, plans and examples.

Position questions show the exact move/side-to-move caption captured at submission. The game coach is one chronological scrollable feed: each question and full answer stays under its own move. Click the move heading to show that board; scrolling does not move the board, and selecting a historical board does not remove later already-played feed entries. “Ideas here” is grounded in the submitted board; explicit theory/history follows its separate route. Older sections below record the evolution of the study system; the current header entry point supersedes the earlier inline links.


Updated 2026-11-23. Teaching rules are in COACH_POLICY.md.

## What to try

1. Open Analyze at the position being studied. The coach retains the actual opening history and highlights supported significant mistakes separately from earlier errors.
2. Read the recognized gambit/variation context directly in **Let’s take a look together**. The knight-marked **Learn more about …** button opens the initial board; its indented child links select a variation directly. The duplicate opening disclosure has been removed.
3. Read the history on the main route, or choose an alternative for its own introduction. The general opening story is not repeated for every branch. White’s plan, Black’s plan and watchpoints explain the selected variation; chat history questions use that same variation. Each selected move has its own note.
4. Use **Show 10 full moves** to expand the initial five-full-move view. The next button adds ten more; chat also understands “Show ten more moves in this variation.” Further moves follow the attributed reference game. Asking to explain a move does not extend the line.
5. Select **Study this game** for the variation’s real game. It occupies the coach view, has its own conversation and displays available reviewed learning moments. Questions refer to that selected game rather than the practice opponent or an unrelated transcript.
6. **Back to opening study** restores its precise route, cursor, expanded line and conversation. **Back to analysis** returns directly to the original position. These return actions remain above the scrolling transcript. **Return to game** exits exploration to the actual practice game.

The current game/save/PGN is preserved. Analysis, chat and source-game views are session state, not cross-device persistence.

## Current curriculum

Nine reviewed families contain 33 selected routes: Scandinavian (five), Italian (four), Ruy Lopez (three), French (four), Caro-Kann (four), Sicilian (three), Queen’s Gambit (four), King’s Knight (three) and Open Game (three). These are useful reviewed branches rather than an exhaustive or popularity-ranked opening database. More specific families replace broad ancestors as the actual move order develops.

The Scandinavian includes the Classical queen route, Modern knight recapture, Blackburne-Kloosterboer pawn gambit, Schiller-Pytel queen route and Valencian retreat. The gambit is a practical risk for Black, not automatically an error or a forced win. Distinguish the voluntary pawn offer from a later failure to recover a pawn or an ill-timed central push.

Opening histories and plans are original reviewed prose. Selected reference moves continue actual recorded games; they are not guaranteed best moves or forced lines. Once the reference reaches the middlegame, the provenance note continues to identify it as a source-game illustration. Extending a finite record stops at its last move. Fresh engine-generated candidate studies remain a separate workflow with per-node searches.

## Sources, storage and validation

- `vendor/opening-examples/*.pgn`: normalized factual mainlines and game headers. No provider commentary or annotated variations.
- `vendor/opening-examples/SOURCE.json`: original game/export URLs, retrieval date, original/normalized checksums and local-analysis provenance.
- `vendor/opening-examples/catalog.json`: 33 game snapshots, 33 route matches, selected review priorities, independently computed engine evidence and a small number of reviewed teaching notes.
- `scripts/prepare-opening-examples.mjs`: verifies file checksums, mainline identity and exact reference-position matching, then emits ignored `public/opening-examples.json`. Normal `npm ci`, `npm run dev` and `npm run build` preparation includes it. No live download is required on another Mac.
- `src/openingExamples.ts`: validates the asset, legal source lines, source URL identity, transpositions and evidence before admission. A reference match preserves the side, castling rights and en-passant rights. A different move order can reach the same reference position; the original game remains intact.

Public Lichess master-explorer and game-export endpoints were used during curation without authentication. Only published route moves were queried, never the learner’s private game. Runtime uses packaged local assets and requires no Lichess account or paid API. Source links open the original public games when selected. This does not establish indefinite availability or unrestricted access to every Lichess endpoint.

Thirty-three real games are packaged. Seventeen have selected locally verified serious-error comparisons under the existing grade policy; reviewed causal explanation coverage is narrower. Games without a verified/explained turning point are not advertised as having one. Source evaluations served only to prioritize potential teaching points; they were not admitted as local grades. Full game commentary and unrestricted strategic conversation remain incomplete.

## Engine evidence and significant mistakes

Normal Stockfish analysis stays separate from the weakened practice opponent. Current-position analysis requests a matching depth-20 comparison. Stored public-game evidence uses full-network Stockfish 19 with a twelve-second search budget, exact history/FEN and equal root/restricted depths. Cache seeding cannot apply it to another game.

Selected graded errors require a supported concrete cause, without an extra raw-pawn cutoff. The separate automatic Light interruption rule uses a significant 1.2-pawn loss or relevant mate transition; it does not change ?!/ ?/ ?? policy thresholds. Important opponent inaccuracies can be learning opportunities as well as the learner’s own errors. Larger losses receive additional supported details, not a proportional amount of generic filler.

The central-exchange motif checks a legal capture/recapture sequence and a stronger knight-development alternative. It can explain how a pawn on e5 would restrict the natural f6 square of an undeveloped knight. It does not claim the pawn is won permanently or that every defense follows the same line. A separate checking-sequence motif explains a later queen capture only when the intervening checks and evasions support that observation. Source-game authorship stays neutral White/Black.

Reviewed notes bind to exact qualified public-game comparisons. For example, the gambit-game note compares a rook move with a bishop move that coordinates pressure against g2; its geometry is checked on that actual position. Published source-game moves, a stronger first engine move and a future engine continuation have different evidential status. Unchecked PV tails are not presented as newly verified recommendations.

## Interface and conversation boundaries

`startOpeningStudy` carries the original analysis snapshot. `extendOpeningStudy` changes the visible source horizon without changing the real game. `startOpeningGame` creates a separate exploration ID and stores the exact parent opening snapshot. Game chat cannot inherit the position/opening thread; returning restores the correct parent thread.

Study navigation is outside the scrolling transcript. `StudyNavigationContext` suppresses duplicate component return buttons while standalone panels retain their own navigation. The older Show me origin-toggle flow is preserved; it is not subject to the new source-game isolation rule. A source-game variation can return to its parent game study without overwriting either source or practice game.

The knight icon uses the app’s original SVG pieces. No image API or artwork dependency was added. The local coding builder drafted the game card; the architect reviewed it and owns chess interpretation, state transitions and verification. Runtime remains structured coaching, with no conversational LLM selected or connected.

## Reviewed opening references

- [Scandinavian overview and history](https://www.chess.com/openings/Scandinavian-Defense)
- [Scandinavian historical discussion](https://www.chess.com/article/view/the-scandinavian-defense-a-history-part-1)
- [Blackburne-Kloosterboer identity](https://www.chess.com/openings/Scandinavian-Defense-Blackburne-Kloosterboer-Gambit)
- [Italian](https://www.chess.com/openings/Italian-Game), [Ruy Lopez](https://www.chess.com/openings/Ruy-Lopez-Opening)
- [French](https://www.chess.com/openings/French-Defense), [Caro-Kann](https://www.chess.com/openings/Caro-Kann-Defense)
- [Sicilian](https://www.chess.com/openings/Sicilian-Defense), [Queen’s Gambit](https://www.chess.com/openings/Queens-Gambit)
- Pinned Lichess CC0 opening-position names under `vendor/lichess-openings`; public factual game links/checksums in the example-source manifest.

## Focus and visual controls

The opening selector uses a contained border focus state; the global thick outer focus outline does not apply to it. Keyboard navigation moves focus to the newly selected move after the board updates, using preventScroll so the old clicked move cannot retain a separate focus frame. Typing fields, native selects, dialogs and modifier keys retain their existing keyboard guards. The expansion and source-game actions share the compact study-action styling, with a transparent resting background and the same typography as neighboring controls.

Alternative introductions describe the reviewed branch and its actual reference game. They do not invent dates, founders or historical origins where those have not been reviewed. The general opening history is reserved for the main route.


## Error explanations and the last-move caption

A matched inaccurate/mistake/blunder/miss grade takes precedence over ordinary development commentary in game lessons and chat, opening routes and candidate notes. The existing annotation thresholds stay unchanged. A selected inaccuracy does not need an additional 1.2-pawn loss to merit its explanation; that attention threshold remains separate for automatic Light interruptions.

The public Leko–Morozevich example includes reviewed lessons for 7...Bg4 (bishop pair versus supporting d5 with ...e6), 11.Na3 (missed timely c4) and 36...Qe1 (missed ...Qe4+ queen trade; Qd6 defends Be7 and attacks pawns). Authored notes require matching full-history evidence and the same recommended move as the reviewed comparison. Equal exchanges are measured as a complete capture sequence. Unsupported strategic errors show explanation not yet verified and the stronger alternative; broad free-form strategic explanation remains incomplete.

Beneath the board, navigation and return actions remain available, followed by only White/Black: SAN. There is no Try a variation action or duplicate analysis title. Capture details are a tooltip; review progress/failure and Retry review are in the coach area.

After building, run `node tests/move-explanations.browser.mjs` for the public-game laptop/phone regression. It checks all three lessons and their scoped chat replies, exact board positions, the simplified caption and preservation of the saved practice game. Unit checks also cover unsupported/stale/changed comparisons, below-threshold inaccuracies and legal geometric claims in the authored notes.


## Discussing the line actually played

A question such as “what about the line I played with [moves]?” uses the actual record even while another continuation is displayed. The resolver matches the complete sequential line and optional move numbers; each move gets its own historical comparison. It does not ask whether all moves would be legal independently on the currently selected board. A missing or ambiguous sequence asks for the starting move number. The supported historical-language classifier is finite; it is not unrestricted natural-language understanding.

The reply explains the played move, distinguishes near-equal alternatives using matched evidence, and discusses the opponent’s recorded reply. Explore played position opens that endpoint in analysis and preserves the real game and previous-analysis return. Future if/considering proposals still refer to the selected board.

Where a guide’s first reply differs from the game’s reply, it can display their scores from the same fresh root, explaining that a star means a particular search’s first choice rather than the only good move. Future nodes are still independently searched. A legal equal pawn recapture prevents a free-material claim; a possible queen recapture followed by knight development can instead illustrate a gain of time. Such an illustration is not declared forced.


## Workspace navigation and room for lessons

On desktop, the board and the right learning workspace align. Opening/candidate/example lessons expand the coach area; use Show moves panel to restore the history/evaluation split. Drag the separator, use Up/Down/Home/End while it is focused, or double-click to reset the split. The composer stays outside the independently scrolling conversation. Existing Back to opening study, Back to analysis and Return to game paths retain their exact saved positions and conversations.

Play resumes the actual game; Analysis restores a paused study when that game has not changed. An explicitly selected historical position or a changed game starts analysis from the new selection. The general move-navigation strip is beneath the board, and move-history clicks use that same cursor. On tablet/phone, use Coach/Moves below the board; switching preserves the question draft.

Evaluation shows a game graph from checked evidence, with White advantage above the middle and Black advantage below. Missing points remain gaps. Click the graph or move its position slider to inspect a position using the normal analysis flow. A graph score is a position evaluation, not a new independently invented mistake grade. PGN export continues to export the actual played game.

Switching header tabs parks/resumes the current analysis. Explicit Return to game closes that study, so a later Analysis starts afresh; Back to analysis/opening continues to restore the saved parent position.
