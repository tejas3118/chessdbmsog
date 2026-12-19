# User Journeys

All steps marked `[OBSERVED]` where seen in UI, `[UNVERIFIED]` where gated/untested, and `[INFERRED]` for recommended error/edge handling in our platform.

## 1. Registration & Onboarding `[UNVERIFIED / INFERRED]`
1. Guest visits `/register` (`[LOCKED]` in authenticated session — redirected to `/home`).
2. `[INFERRED]` User enters email, username, password, and selects starting skill level (e.g., Beginner/Intermediate/Advanced) to seed initial rating.
3. **Alternate Path**: User signs up via OAuth (`Google`, `Apple`, `Facebook`, `Discord`, `Twitch` — OAuth providers `[OBSERVED]` in `/settings/account`).
4. **Error Cases `[INFERRED]`**: Duplicate username/email, weak password, invalid email format, expired verification link.

## 2. Random-Opponent Game (`/play/online`) `[OBSERVED]`
1. User navigates to `/play/online` (or clicks quick-play pill on `/home`).
2. User selects time control (e.g., `10 min (Rapid)`), or opens `Custom Challenge` to configure `Rated` toggle, `I play as` (when unrated), and `Rating Range` (`±25` to `±400`).
3. User clicks `Start Game` to enter the matchmaking queue.
4. **Alternate Path**: User browses `Open Challenges` to accept an existing seek.
5. **Error Cases `[INFERRED]`**: No opponent found within rating range (expand range prompt), network disconnect while queued, duplicate active game guard.

## 3. Game with a Friend (`/play/online/friend` & Custom Challenge Link) `[OBSERVED]`
1. User navigates to `/play/online/friend` (or `Play a Friend` on `/home`).
2. User searches by username or selects an online friend from the `Friends` list, configures time control/rated/color, and sends a challenge.
3. **Alternate Path**: User clicks `Challenge Link` in `Custom Challenge` to generate a shareable URL and sends it externally.
4. **Error Cases `[INFERRED]`**: Friend offline/declines challenge, expired or already-claimed challenge link.

## 4. Playing and Finishing a Game (`/play/computer` & Live Board) `[OBSERVED]`
1. Game starts; board (`wc-chess-board`), player cards, and dual clocks render.
2. Players alternate moves via drag-and-drop or click-to-move; legal move dots (`hint`) and last-move highlights appear; move list (`wc-simple-move-list`) records SAN and per-ply time spent.
3. Player uses in-game controls as needed (`Flip Board`, `Settings`, `Mute`, or `Undo`/`Show Hint` in bot games).
4. Game ends via checkmate, resignation, timeout, stalemate/draw, or early abort (`Game Aborted` modal observed on move-1 resign vs bot).
5. Result screen displays outcome (`1-0` / `0-1` / `1/2-1/2`) and actions: `Game Review`, `Rematch`, `New Game` / `New Bot`.
6. **Error Cases `[INFERRED]`**: Illegal move rejected/snaps back, clock flag (timeout), WebSocket disconnect/reconnection grace window.

## 5. Puzzles (`/puzzles`, `/puzzles/rated`, `/daily`, `/puzzles/rush`) `[OBSERVED]`
1. User opens `/puzzles` and clicks `Solve Puzzles` (or `/daily` for the daily puzzle, `/puzzles/rush` for timed/survival).
2. Board displays position with turn prompt (`White to move`) and timer (`0:08`).
3. User plays candidate move; system validates against solution line, plays opponent reply, or marks incorrect.
4. On completion, puzzle rating, streak, and XP update.
5. **Alternate Path**: User clicks `Hint` (highlights piece square; second click `Move` plays solution) or `View Path` after solving.
6. **Error Cases**: Daily free-tier limit reached in Puzzle Rush (`[LOCKED]`), 3 strikes in Puzzle Rush ends run (`[OBSERVED]`).

## 6. Lessons (`/learn`, `/lessons/all-lessons`, `/lessons/{unit}/{slug}`) `[OBSERVED]`
1. User opens `/learn` and clicks `Next Lesson` (or browses `/lessons/all-lessons` filtered by `Category`, `Level`, `Theme`, `Instructor`).
2. Lesson player loads; user watches/listens (`Toggle Lesson Audio`) and clicks `Start`.
3. User completes interactive board challenges (`Challenge 1/4`..`4/4`) using move prompts and hints.
4. Progress updates on the learning path.
5. **Error Cases**: Free-tier daily lesson limit reached (`[LOCKED]` behind paid membership).

## 7. Analysing a Finished Game (`/games/archive` -> `/analysis/game/live/{id}/review` & `/analysis`) `[OBSERVED]`
1. User opens `/home` or `/games/archive` and clicks `Review` on a finished game.
2. Game Review loads coach verdict, eval graph (`-10` to `+10`), Accuracy %, Game Rating, phase breakdown, and 11-tier move classifications.
3. User clicks `Start Review` to step through critical moments, or opens `/analysis` for free-form Stockfish multi-PV analysis (`depth=22`) and `Explore` (Openings Explorer).
4. **Error Cases**: Free-tier daily Game Review limit reached (`[LOCKED]`), invalid PGN/FEN on import (`[INFERRED]`).

## 8. Profile & Friends (`/member/{username}`, `/friends`) `[OBSERVED]`
1. User views `/member/{username}` to inspect ratings, game history, awards, clubs, and activity feed, or clicks `Edit Profile`.
2. User opens `/friends` to search by username, copy `Friend Link`, send email invite, `Send Message`, or view friends-only leaderboards (`?friendsOnly=1`).
3. **Error Cases `[INFERRED]`**: Profile not found (404), privacy settings hiding activity/online status.

## 9. Tournaments & Clubs (`/play/online/tournaments`, `/clubs/home`, `/club/{slug}`) `[OBSERVED]`
1. User opens `/play/online/tournaments`, filters by format (`Arena`/`Swiss`/`Daily`) or type, and clicks `Join` on an upcoming/open tournament.
2. User opens `/clubs/home`, searches for a club, views `/club/{slug}` (events, team matches, forums, admins), and clicks `Join Club`.
3. **Error Cases**: Attempting to view club `Chat` before joining (`[LOCKED]` — "Join this club to view chat"), rating cap mismatch (e.g. `≤1199` Swiss).

## 10. Account & Membership Settings (`/settings/*`, `/membership`) `[OBSERVED]`
1. User opens `/settings` from the sidebar and navigates across 10 tabs (`Board & Pieces`, `Gameplay`, `Profile`, `Interface`, `Social`, `Coach`, `Notifications`, `Account`, `Membership`, `Accessibility`).
2. On `/settings/account`, user updates password, email, 2FA, OAuth links, or clicks `Log Out on All Devices` / `Close Account`.
3. On `/membership`, user compares `Gold`, `Platinum`, `Diamond`, and `Friends & Family` plans (`Monthly` vs `Yearly`).
4. **Error Cases `[INFERRED]`**: Mismatched `New password` / `Retype password`, invalid current password/2FA code, payment authorization failure.
