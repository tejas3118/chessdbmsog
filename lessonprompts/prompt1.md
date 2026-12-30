RULES: ChessDB task. Reuse the existing stack, SQLite database, auth and
dark theme. Read only related files. No code recaps.

- Table lessons: id, title, description, level, category, playlist_id
  (unique), position. Table lesson_progress: user_id, lesson_id,
  completed; unique per user + lesson.
- Seed script: upsert seed/lessons.csv by playlist_id, taken from the
  "list=" part of youtube_url. Add an npm command. Don't invent data.
- "Learn" page: playlist cards filtered by level and category.
- Lesson page: responsive embed using
  https://www.youtube.com/embed/videoseries?list=PLAYLIST_ID
  with description, "Mark complete" and a tick on completed cards.

TEST: seed twice (no duplicates), play a playlist, mark it complete and
refresh. Give files changed, the seed command and a localhost link, then
stop.