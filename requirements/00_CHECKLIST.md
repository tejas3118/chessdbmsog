# Requirements Gathering Checklist

Status legend: `TODO` | `DONE` | `IN_PROGRESS` | `LOCKED` | `UNVERIFIED`

## Phase 1 & 2: Sections & Pages
- [x] Shared Chrome (Header, Left/Top Nav, Footer) — `DONE`
- [x] Home (`https://www.chess.com/home`) — `DONE` (logged-in dashboard; guest `/` not yet checked)
- [x] Play (`/play`, `/play/online`, Custom Challenge, `/play/online/friend`, `/play/computer`, `/variants`) — `DONE`
- [x] Chess Gameplay Deep-Dive (board, settings, clock, move list/times, hints, undo, resign, game over modal) — `DONE` (verified vs Bot; live human draw/takeback/rematch/abandonment `UNVERIFIED`)
- [x] Puzzles (`/puzzles`, `/puzzles/rated`, `/daily`, `/puzzles/rush`, `/puzzles/battle`) — `DONE`
- [x] Learn (`/learn`, `/lessons/all-lessons`, `/lessons/learn-the-openings`, lesson player) — `DONE`
- [x] Train (`/train` hub: courses, insights, classroom, endgames, practice) — `DONE`
- [x] Analysis (`/analysis`, Board Editor, `/analysis/game/live/{id}/review`, `/games/archive`) — `DONE`
- [x] Watch (`/watch`, `/events`, `/events/{slug}`, `/tv/schedule`, `/streamers`) — `DONE`
- [x] News / Articles (`/news`, `/news/view/{slug}`, `/articles`, `/blogs`) — `DONE`
- [x] Social / Community (`/community`, `/member/{username}`, `/friends`, `/clubs/home`, `/club/{slug}`, `/forum`, messaging/notifications UI) — `DONE`
- [x] Compete (`/play/online/tournaments`, `/tournaments`, `/tournament/{slug}`, `/leaderboard`, `/leagues`) — `DONE`
- [x] Membership / Pricing Tiers (`/membership`) — `DONE`
- [x] Auth & Account (`/settings/*` `DONE`; `/login` & `/register` `LOCKED` due to active session redirect) — `DONE`
- [x] Help / Support / Terms / Fair Play (`/support`, `/cheating`) — `DONE`

## Phase 3–6: Synthesis
- [x] Phase 3: Database Entities (`03_DB_ENTITIES.md`) — `DONE`
- [x] Phase 4: User Journeys (`04_USER_JOURNEYS.md`) — `DONE`
- [x] Phase 5: Technical Recommendations (in `CHESS_PLATFORM_REQUIREMENTS.md`) — `DONE`
- [x] Phase 6: Final Report (`CHESS_PLATFORM_REQUIREMENTS.md`) — `DONE`
