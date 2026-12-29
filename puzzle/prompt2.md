TASK: Import my 100 sample puzzles using the existing Puzzle model.

FILE: lichess_sample_100.csv.xlsx (path passed as --file). It is a real
XLSX workbook despite ".csv" in the name.

TOKEN RULES: Read only the Puzzle model and DB connection. Don't print
file contents. Don't modify the source file.

PARSING
- Read the first sheet with an XLSX library.
- If each row is one comma-joined string in column A, parse it as CSV.
- Match columns by header name: PuzzleId, FEN, Moves, Rating,
  RatingDeviation, Popularity, NbPlays, Themes, GameUrl, OpeningTags,
  DailyDate. Stop if any header is missing.
- Trim values. Moves, Themes, OpeningTags: split on spaces; empty -> [].
- DailyDate: Unix milliseconds -> date; also accept an Excel date cell;
  empty -> null.

VALIDATION
- PuzzleId: 5 letters/digits, stored as text. Flag anything else.
- Ratings and counts must be numeric.
- Validate FEN and replay all Moves with a chess library. FEN is the
  position before Moves[0].
- Skip invalid rows; log row number, ID and reason.

WRITING: upsert by PuzzleId.

TESTS: run twice; the second run must add no records. Fetch 3 puzzles by
ID and compare every field with the file. Test one rating filter and one
theme filter with a direct DB query.

REPORT: inserted, updated, skipped, test results and the run command.
give localhost link Then stop.