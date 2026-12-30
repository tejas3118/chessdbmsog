RULES: ChessDB task. Reuse the existing stack, SQLite, chessboard and
theme. Read only related files. Don't print the data files. No code recaps.

1. Table openings: eco, family, name, pgn, uci, final_fen; unique on pgn.
2. Import script for seed/openings/a.tsv to e.tsv (tab-separated: eco,
   name, pgn). family = name before ":". Replay pgn to get uci and
   final_fen. Upsert by pgn. Add an npm command.
3. Learn > Openings: searchable family list, then variations.
4. Viewer: board beside move list; Start, Back, Next, End, Autoplay,
   arrow keys and scroll over board. Click a move to jump. Show named
   branches from the current position.

TEST: import twice (no duplicates) and step through 3 openings. Give files
changed, the command and a localhost link, then stop.