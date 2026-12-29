Add two scripts using the existing Puzzle model and importer:
1. export: write all puzzles to seed/puzzles.csv with the Lichess column
   names and formats (arrays space-separated, DailyDate in Unix ms).
2. seed: import every row of seed/puzzles.csv by upsert, with no
   popularity, play-count or rating-band filters.
Add both to package.json scripts, keep data/ in .gitignore, and add
3 README lines for teammates. Don't print puzzle data. Run export once,
report the row count, then stop.