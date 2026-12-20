Phase 13a only: the Stockfish engine wrapper and the /analysis page. No bots, no review yet.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/analysis.md.

ENGINE
- In client: install the current Stockfish WASM npm package. Read its README for how to load it as a Web Worker under Vite; do not guess the API. Prefer a single-threaded "lite" build that does NOT need SharedArrayBuffer / COOP+COEP headers.
- src/engine/stockfish.js wrapper: init() (UCI handshake: uci, isready), setOption(name,value), evaluate({fen, depth|movetime, multiPv}) -> Promise of {lines:[{multipv, depth, scoreCp|mate, pv:[uci...]}], bestmove}, stop(), terminate(). Queue requests: always stop the running search and wait for its bestmove before starting the next one, so results never mix. Normalise scores to WHITE's perspective (UCI reports from the side to move).
- Pure parser src/engine/parseInfo.js for UCI "info ... score cp|mate ... pv ..." and "bestmove" lines.
ANALYSIS PAGE /analysis
- Load a PGN or FEN (paste or file upload) with clear validation errors; step through moves (First, Prev, Next, Last, arrow keys); flip; vertical eval bar; 3 engine lines (multiPV=3) with depth and score, clicking a line plays its first move on the board for exploration.
- Board editor ("Set up position"): piece palette, remove, side to move, castling rights K Q k q, Reset, Clear, live FEN, validate with chess.js before loading into analysis.
TESTS: parseInfo on sample UCI lines (cp, mate, negative mate, multipv, no pv); score normalisation for black to move; PGN/FEN loader rejects invalid input; client `npm run build` passes.
VERIFY IN A REAL BROWSER with your browser tool and include screenshots: load the start position, see an eval and 3 lines; load a PGN and step through it; load a mate-in-1 FEN and see a mate score. Do not claim it works without this.
Update docs/PROGRESS.md. Do not start 13b.