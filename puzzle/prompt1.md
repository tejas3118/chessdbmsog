TASK: Add a Puzzle database model to my existing chess clone (ChessDB).

TOKEN RULES: Inspect only DB config, model files and package manifest.
Keep the reply short, with no code recaps.

CONSTRAINTS: Reuse the current database, ORM and conventions. No new
database without asking. No UI, API, import, chessboard or auth changes.

FIELDS
- PuzzleId: string, required, unique, case-sensitive
- FEN: string, required
- Moves: array of UCI strings, required, at least 2
- Rating: integer, required
- RatingDeviation: integer
- Popularity: integer, -100 to 100
- NbPlays: integer, 0 or more
- Themes: string array, default []
- GameUrl: string
- OpeningTags: string array, default []
- DailyDate: date, nullable, default null

INDEXES: unique on PuzzleId; also Rating, Themes, Popularity and
DailyDate, using index types suited to this database.

Add a migration if the project uses them; do not reset existing data.

DONE WHEN: the app still starts and the model and indexes exist.
Report files changed and the schema, then stop.