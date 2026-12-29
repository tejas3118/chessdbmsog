Extend the existing puzzle import script to import 10000 puzzles from the
file in data/ named lichess_db_puzzle.csv (or lichess_db_puzzle.csv.zst).
Don't open or print it yourself.

- Detect zstd by the file's first bytes, not its name. If compressed,
  stream-decompress; otherwise read as CSV. Never load it all into memory.
- Reuse the current parsing, validation and upsert logic.
- Flags: --file, --limit (stop after that many valid puzzles).
- Import only Popularity >= 80 and NbPlays >= 500.
- Split evenly over rating bands: <1000, 1000-1399, 1400-1799,
  1800-2199, 2200+ (2000 each for limit 10000).
- Write in batches of 1000.

Test with --limit 100 only. Then give me the exact command for 10000
and stop.