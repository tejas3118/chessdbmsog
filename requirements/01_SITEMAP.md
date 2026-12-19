# Sitemap

| URL | Page Name | Purpose | Access (Public/Logged-in/Paid/Unknown) | Parent Page |
|---|---|---|---|---|
| `https://www.chess.com/home` | Home | User dashboard with quick-play, daily tasks, stats, friends, activity feed | Logged-in `[OBSERVED]` | Root |
| `https://www.chess.com/play` | Play Hub | Central router for all play modes & game history | Public / Shared `[OBSERVED]` | `/home` |
| `https://www.chess.com/play/online` | Play Online | Live matchmaking lobby, quick play, & Custom Challenge setup | Public / Shared `[OBSERVED]` | `/play` |
| `https://www.chess.com/play/online/friend` | Play a Friend | Challenge friends by username search or friend list | Logged-in `[OBSERVED]` | `/play/online` |
| `https://www.chess.com/play/computer` | Play Bots | Play vs AI bots across difficulty & themed tiers | Public / Shared `[OBSERVED]` | `/play` |
| `https://www.chess.com/variants` | Chess Variants | Directory of chess variants with live player counts | Public / Shared `[OBSERVED]` | `/play` |
| `https://www.chess.com/puzzles` | Puzzles Hub | Puzzles landing/overview & entry to rated puzzles | Public / Shared `[OBSERVED]` | `/home` |
| `https://www.chess.com/puzzles/rated` | Rated Puzzles | Interactive tactical puzzles with rating, streak, XP, hints | Public / Logged-in `[OBSERVED]` | `/puzzles` |
| `https://www.chess.com/daily` | Daily Puzzle | Daily featured puzzle with date navigation & solve count | Public / Shared `[OBSERVED]` | `/puzzles` |
| `https://www.chess.com/puzzles/rush` | Puzzle Rush | Timed/survival puzzle rush (3min, 5min, Survival, 3 strikes) | Public / Free-capped `[OBSERVED]` | `/puzzles` |
| `https://www.chess.com/puzzles/battle` | Puzzle Battle | Head-to-head real-time puzzle competition | Logged-in `[OBSERVED]` | `/puzzles` |
| `https://www.chess.com/learn` | Learn / Lessons Path | Linear learning path grouped by skill tier & units | Public / Free-capped `[OBSERVED]` | `/home` |
| `https://www.chess.com/lessons/all-lessons` | Lesson Library | Searchable/filterable catalog of all lessons & courses | Public / Free-capped `[OBSERVED]` | `/learn` |
| `https://www.chess.com/lessons/learn-the-openings` | Learn the Openings | Opening-specific lesson catalog | Public / Free-capped `[OBSERVED]` | `/learn` |
| `https://www.chess.com/lessons/{unit}/{slug}` | Lesson Player | Interactive video/challenge lesson player | Public / Free-capped `[OBSERVED]` | `/learn` |
| `https://www.chess.com/train` | Train Hub | Hub for Courses, Analysis, Insights, Classroom, Endgames, Practice | Public / Shared `[OBSERVED]` | `/home` |
| `https://www.chess.com/analysis` | Analysis & Board Editor | PGN/FEN import, Stockfish multi-PV eval, Board Editor, Openings Explorer | Public / Shared `[OBSERVED]` | `/train` |
| `https://www.chess.com/games/archive` | Game Archive | User's past games list with links to Game Review | Logged-in `[OBSERVED]` | `/play` |
| `https://www.chess.com/analysis/game/live/{id}/review` | Game Review | Post-game engine accuracy, eval graph, move classifications, coach summary | Logged-in / Free-capped `[OBSERVED]` | `/games/archive` |
| `https://www.chess.com/watch` | Watch Hub | ChessTV live stream, TV schedule, featured events, live streamers, top leaderboards | Public / Shared `[OBSERVED]` | `/home` |
| `https://www.chess.com/events` | Events Hub | Current/Upcoming/Past tournaments & broadcasts, live ratings, community broadcasts | Public / Shared `[OBSERVED]` | `/watch` |
| `https://www.chess.com/events/{slug}` | Event Live/Replay Viewer | Live broadcast board, games, results, schedule, news | Public / Shared `[OBSERVED]` | `/events` |
| `https://www.chess.com/tv/schedule` | TV Schedule | Full ChessTV broadcast schedule | Public / Shared `[OBSERVED]` | `/watch` |
| `https://www.chess.com/streamers` | Streamers Directory | Live chess streamers directory | Public / Shared `[OBSERVED]` | `/watch` |
| `https://www.chess.com/news` | News Feed | Language-filtered & searchable chess news articles | Public / Shared `[OBSERVED]` | `/community` |
| `https://www.chess.com/news/view/{slug}` | Article Reader | News article reader with structured match coverage & share bar | Public / Shared `[OBSERVED]` | `/news` |
| `https://www.chess.com/community` | Community Hub | Directory of Connect, Players, and Content social sections | Public / Shared `[OBSERVED]` | `/home` |
| `https://www.chess.com/member/{username}` | Member Profile | Profile header, ratings, game history, stats, posts, friends, awards, clubs | Public / Logged-in `[OBSERVED]` | `/community` |
| `https://www.chess.com/friends` | Friends | Friend search, invite links, friend actions, friends-only leaderboards | Logged-in `[OBSERVED]` | `/community` |
| `https://www.chess.com/clubs/home` | Clubs Discovery | User's clubs, nearby clubs, club search | Public / Logged-in `[OBSERVED]` | `/community` |
| `https://www.chess.com/club/{slug}` | Club Detail | Club info, join/challenge, chat (`[LOCKED]`), events, forums, announcements, admins | Public / Member-gated `[OBSERVED]` | `/clubs/home` |
| `https://www.chess.com/forum` | Forums | 22 forum categories, search, new topic, topic list & threaded replies | Public / Logged-in `[OBSERVED]` | `/community` |
| `https://www.chess.com/play/online/tournaments` | Online Tournaments | Live Arena/Swiss tournaments list & join actions | Public / Logged-in `[OBSERVED]` | `/play/online` |
| `https://www.chess.com/tournaments` | Tournament Directory | Directory of live, daily, upcoming, and completed tournaments | Public / Shared `[OBSERVED]` | `/play` |
| `https://www.chess.com/tournament/{slug}` | Tournament Detail | Rules, pairings, standings, players roster, trophies | Public / Logged-in `[OBSERVED]` | `/tournaments` |
| `https://www.chess.com/leaderboard` | Leaderboard | Global/country/friends rankings across 15 game/training modes | Public / Shared `[OBSERVED]` | `/play` |
| `https://www.chess.com/leagues` | Leagues | Weekly 50-player divisions, trophy points, promotion tiers | Logged-in `[OBSERVED]` | `/home` |
| `https://www.chess.com/membership` | Membership | Pricing tiers (`Gold`, `Platinum`, `Diamond`, `Friends & Family`) | Public / Logged-in `[OBSERVED]` | `/home` |
| `https://www.chess.com/settings` | Settings | 10-tab user, board, gameplay, notification, privacy & account settings | Logged-in `[OBSERVED]` | Sidebar |
| `https://www.chess.com/login` / `/register` | Login / Register | Guest auth (redirected to `/home` in authenticated session) | Public (Guest) `[LOCKED]` | Root |
| `https://www.chess.com/support` | Support | Redirects to help drawer / `support.chess.com/en/` (11 categories) | Public / Shared `[OBSERVED]` | Footer |
| `https://www.chess.com/cheating` | Cheating & Fair Play | Fair play policy, cheat detection overview, reporting flow | Public / Shared `[OBSERVED]` | Footer |
| `https://www.chess.com/legal/user-agreement` | User Agreement | Terms of service | Public (expected) | Footer |
