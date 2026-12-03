# Chess Coach

Chess Coach is a local-first app for playing and studying chess. You play untimed games against Stockfish in the browser, ask for a hint or an explanation, and study openings or games from a PGN, Lichess, or Chess.com. An optional model on your own computer, Ollama’s `qwen3:8b`, can help phrase lessons. The app does not call a paid AI API. Games stay in the browser.

![Play on a laptop, with the coach beside the board](docs/screenshots/desktop-play.png)

![Opening study, with plans and a recorded line](docs/screenshots/openings.png)

![The same board on a phone](docs/screenshots/mobile-play.png)

The screenshots are the app with the optional model turned off, so the text is the built-in teaching. In the opening study, the short “lesson unavailable” note means that model is off. The plans and the example game underneath do not need it.

## Quick start

You need [Node.js](https://nodejs.org/) 22.12 or newer (`node -v`) and npm. [Google Chrome](https://www.google.com/chrome/) is used by the browser tests. [Ollama](https://ollama.com/) is optional.

```sh
git clone https://github.com/yatskan/chess-coach-ai.git
cd chess-coach-ai
npm ci
npm run dev
```

Open **http://127.0.0.1:5186**. The dev server listens only on this machine. Stop it with Ctrl+C. If port 5186 is already in use, the server refuses to start.

`npm ci` installs the pinned dependencies and copies the Stockfish browser engine into a local folder that Git does not track. The first load of that engine in the browser is large (about 100 MB).

### Optional local model

The built-in coach works without a language model. For model-written opening lessons and some chat replies, install [Ollama](https://ollama.com/), then:

```sh
ollama pull qwen3:8b
```

Leave Ollama running. The dev server forwards coach requests to `127.0.0.1:11434`. There is no automatic download and no paid inference. To force the built-in coach even when Ollama is running:

```sh
CHESS_COACH_OLLAMA_MODEL=off npm run dev
```

## What it does

- Untimed games against Stockfish, as White or Black. A **500–2500** slider sets the practice strength before the game. From Stockfish’s native Elo floor (about 1320) upward, the app passes that number to Stockfish’s `UCI_Elo` control. Below that floor, it uses a slower, lower-effort setting. That lower range is not a verified 500 Elo, and none of the slider is a Chess.com, Lichess, or FIDE rating.
- A separate, full-strength Stockfish analyst for the evaluation bar and move marks. A move that clearly outperforms the alternatives can earn `!`, and a verified piece sacrifice can earn `!!`. The app assigns grades using its own [annotation policy](docs/ANNOTATION_POLICY.md).
- Hints, short explanations, and “show me” lines. Trying a variation does not change the saved game.
- Opening lessons: named lines, plans for both sides, and real example games with source links.
- PGN import, plus browsing public games by opening. Lichess uses a public OAuth client and PKCE (no client secret in this repo). Chess.com uses its published player archives, without a sign-in.
- Piece sets and board colors saved in this browser. On portrait phones, **Fit screen** keeps the board and scrollable coach together and gives the coach more space during study. Use the expand icon beneath the board to make it larger, and tap it again for more room to read the coach. Scroll to the top of the page to reach the main menu. **Expand panel** gives long variations more room, and **Board ↑** jumps back to the board in the expanded layout. Switching panels preserves your question draft.

## Architecture

| Piece | Role |
| --- | --- |
| React 19, TypeScript, Vite | The interface. Dev server on `127.0.0.1:5186`. |
| [chess.js](https://github.com/jhlywa/chess.js) | Legal moves, game state, and PGN. The model is not allowed to invent moves. |
| Stockfish 19 (browser builds) | Separate opponent and full-network analyst. Touch-first devices use the smaller Lite build for the opponent to reduce download and startup time. Both opponent builds use the same slider controls. GPL-3.0. Copied from the pinned `stockfish@19.0.1` package at install time. |
| Lichess opening data | A pinned CC0 snapshot of [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), validated and indexed at build time. Finite coverage, not a complete theory book. |
| Ollama `qwen3:8b` (optional) | Phrases checked facts into a reply. Structured coaching remains when it is off or its answer fails checks. |
| Browser storage | The current game and appearance settings. There is no account and no server-side game database. |

## Tests

```sh
npm test
npm run build
npm run test:browser
```

`npm test` runs the unit tests. `npm run build` typechecks and builds the production bundle. `npm run test:browser` needs Google Chrome. It serves a temporary copy of the build on its own port and closes the browser afterward.

## Personal hosting (optional)

The app is a local website. To open the same build on your phone without putting it on the public internet:

1. `npm run build`, then `npm run preview`. Preview listens on `127.0.0.1:5187`.
2. Use a private network, such as [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), to give that local port an HTTPS address only your own devices can open. Pick a port that does not collide with anything else you already host.
3. On Android Chrome, open that address and use **Add to Home screen** / **Install**. The icon opens Chess Coach in its own window.
4. Games belong to each browser. Export PGN from one device and upload it from **Browse games** on the other.

A computer that should stay reachable can start `npm run preview` at login with a user launch agent. The machine has to be awake.

## License

The application code is [MIT](LICENSE), copyright Yuval Yatskan. Stockfish is GPL-3.0 and is downloaded as a dependency rather than committed here. Piece artwork, opening data, and example games have their own notices. Read [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) before redistributing a build that includes the engine.

A short note on how the project was made: [docs/HOW_I_BUILT_THIS.md](docs/HOW_I_BUILT_THIS.md).
