RULES: ChessDB task. Reuse the existing sidebar, flyout menu, stack,
SQLite database, auth and dark theme. Read only related files. No code
recaps.

1. MENU
- Under "Watch", add an enabled "Videos" option above "Live Games".
- Keep "Live Games" as "Soon". Don't change the Learn menu.

2. DATA
- Table videos: id, title, description, level, category, playlist_id
  (unique), position. Table video_progress: user_id, video_id, completed;
  unique per user + video.
- Seed script: upsert seed/lessons.csv (columns title,description,level,
  category,youtube_url,position) by the "list=" ID in youtube_url. Add an
  npm command. Don't invent links.
- If a lessons feature already exists, reuse it instead of duplicating it.

3. PAGES
- /watch/videos: playlist cards filtered by level and category, with a
  message if empty.
- Player page: responsive embed using
  https://www.youtube.com/embed/videoseries?list=PLAYLIST_ID
  with title, description, "Mark as watched" and a back button.

TEST: seed twice (no duplicates), open Watch > Videos, play a playlist,
mark it watched and refresh. Give files changed, the seed command and a
localhost link, then stop.