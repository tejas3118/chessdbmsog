# Chess Platform Requirements Specification

> **Evidence Tags**: `[OBSERVED]` = directly observed on Chess.com during requirements gathering | `[LOCKED]` = gated behind login/paywall/membership or redirected in authenticated session | `[INFERRED]` = recommended design/architecture for our independent, ad-free platform.

---

## 1. Project Overview
- **Goal**: Build an independent, **ad-free** chess platform from scratch with a real relational database, real-time multiplayer gameplay, chess engine integration, puzzles, learning tools, social features, and competitive formats.
- **Scope Exclusions**: All advertising slots, ad-removal upsells, cookie/promo popups, and third-party ad networks are **out of scope**.
- **Priority Tiers**:
  - **P0 (MVP)**: Auth, live & bot chess gameplay with full rules + clocks, matchmaking/challenges, game storage, basic ratings, user profile, core settings.
  - **P1 (Complete Platform)**: Puzzles (rated, daily, rush), lessons & courses, Stockfish analysis & Game Review, friends, clubs, tournaments, leaderboards, support & fair-play reporting.
  - **P2 (Advanced / Optional)**: Puzzle Battle, chess variants, live streaming/broadcasts, news/articles, activity feed, weekly leagues, optional memberships/monetisation.

---

## 2. Site Structure & Page Inventory

### Shared Navigation & Chrome `[OBSERVED]`
- **Left Sidebar (`nav[aria-label="Main"]`)**: Logo (`/home`), `Play` (`/play`), `Puzzles` (`/puzzles`), `Learn` (`/learn`), `Train` (`/train`), `Watch` (`/watch`), `Community` (`/community`), `Other` (`/other`), `Search`, Profile (`/member/{username}`), Quick actions (`Friends`, `Messages`, `Notifications`, `Settings`).
- **Footer (`contentinfo`)**: `Support` (`/support`), `Language` selector, `About` (`/about`), `Students`, `Jobs`, `Developers`, `User Agreement` (`/legal/user-agreement`), `Privacy Policy` (`/legal/privacy`), `Cheating & Fair Play` (`/cheating`), `Compliance`.

### Page Inventory (`[OBSERVED]` unless noted)
| URL | Page Name | Purpose | Access | Parent |
|---|---|---|---|---|
| `/home` | Home Dashboard | Quick-play, daily tasks, stats, friends, activity feed | Logged-in | Root |
| `/play` | Play Hub | Router for play modes, game history, leaderboard | Public / Shared | `/home` |
| `/play/online` | Play Online | Live matchmaking, quick start, Custom Challenge | Public / Shared | `/play` |
| `/play/online/friend` | Play a Friend | Challenge friends by search or friend list | Logged-in | `/play/online` |
| `/play/computer` | Play Bots | Play vs AI bots across difficulty & themed tiers | Public / Shared | `/play` |
| `/variants` | Chess Variants | Directory of 15 variants with live player counts | Public / Shared | `/play` |
| `/puzzles` | Puzzles Hub | Puzzle overview, rating/streak/level stats | Public / Shared | `/home` |
| `/puzzles/rated` | Rated Puzzles | Tactical puzzles with rating, streak, XP, hints | Public / Logged-in | `/puzzles` |
| `/daily` | Daily Puzzle | Featured daily puzzle with date nav & solve count | Public / Shared | `/puzzles` |
| `/puzzles/rush` | Puzzle Rush | 3-min, 5-min, Survival (3 strikes) | Public / Free-capped | `/puzzles` |
| `/puzzles/battle` | Puzzle Battle | Head-to-head real-time puzzle competition | Logged-in | `/puzzles` |
| `/learn` | Learn Path | Skill-tier linear learning path & units | Public / Free-capped | `/home` |
| `/lessons/all-lessons` | Lesson Library | Filterable catalog of lessons & courses | Public / Free-capped | `/learn` |
| `/lessons/{unit}/{slug}` | Lesson Player | Interactive video + board challenge player | Public / Free-capped | `/learn` |
| `/train` | Train Hub | Courses, Analysis, Insights, Classroom, Endgames, Practice | Public / Shared | `/home` |
| `/analysis` | Analysis & Board Editor | PGN/FEN import, Stockfish multi-PV, Board Editor, Explore | Public / Shared | `/train` |
| `/games/archive` | Game Archive | Past games list with links to Game Review | Logged-in | `/play` |
| `/analysis/game/live/{id}/review` | Game Review | Accuracy %, eval graph, 11 move classifications, coach summary | Logged-in / Free-capped | `/games/archive` |
| `/watch` | Watch Hub | Live stream embed, TV schedule, events, streamers | Public / Shared | `/home` |
| `/events` & `/events/{slug}` | Events & Live Viewer | Tournament broadcasts, live/replay board, results | Public / Shared | `/watch` |
| `/news` & `/news/view/{slug}` | News & Article Reader | Language-filtered news feed & article reader | Public / Shared | `/community` |
| `/community` | Community Hub | Directory of Connect, Players, Content sections | Public / Shared | `/home` |
| `/member/{username}` | Member Profile | Bio, ratings, game history, stats, awards, clubs | Public / Logged-in | `/community` |
| `/friends` | Friends | Friend search, invite links, messaging, friends leaderboard | Logged-in | `/community` |
| `/clubs/home` & `/club/{slug}` | Clubs | Club discovery, events, team matches, forums, gated chat | Public / Member-gated | `/community` |
| `/forum` | Forums | 22 categories, search, topic list, threaded posts | Public / Logged-in | `/community` |
| `/play/online/tournaments` & `/tournaments` | Tournaments | Live Arena/Swiss & Daily tournament lobbies & directory | Public / Logged-in | `/play/online` |
| `/tournament/{slug}` | Tournament Detail | Rules, pairings, standings, roster, trophies | Public / Logged-in | `/tournaments` |
| `/leaderboard` | Leaderboards | Global/Country/Friends rankings across 15 modes | Public / Shared | `/play` |
| `/leagues` | Leagues | Weekly 50-player divisions, trophy points, 8 tiers | Logged-in | `/home` |
| `/membership` | Membership | Pricing tiers (`Gold`, `Platinum`, `Diamond`, `Family`) | Public / Logged-in | `/home` |
| `/settings/*` | Settings | 10-tab user, board, gameplay, notification & account settings | Logged-in | Sidebar |
| `/login` & `/register` | Auth | Guest login/registration (`[LOCKED]` in active session) | Public (Guest) | Root |
| `/support` & `/cheating` | Support & Fair Play | 11-category Help Center, anti-cheat policy, reporting | Public / Shared | Footer |

---

## 3. Feature Inventory
Detailed per-section feature tables are maintained in `/requirements/02_FEATURES/`:
- `home.md` — Shared Chrome & Home Dashboard
- `play.md` — Play Modes, Custom Challenge, Play a Friend, Bots, Variants & Chess Gameplay Deep-Dive
- `puzzles.md` — Rated Puzzles, Daily Puzzle, Puzzle Rush, Puzzle Battle
- `learn_train.md` — Learn Path, Lesson Library, Lesson Player, Train Hub
- `analysis.md` — Analysis Board, Board Editor, Game Review
- `watch_news.md` — Watch Hub, Events & Live Viewer, News Feed & Article Reader
- `social_community.md` — Community Hub, Member Profile, Friends, Clubs, Forums, Messaging/Notifications UI
- `compete.md` — Tournaments (Arena/Swiss/Daily), Leaderboards, Weekly Leagues
- `account_membership_support.md` — Membership Tiers, 10-Tab Settings, Auth (`[LOCKED]`), Support Center, Fair Play Reporting

---

## 4. Functional Requirements

| ID | Requirement | Expected Behaviour | Priority | Evidence |
|---|---|---|---|---|
| **FR-001** | User Registration & Login | Users can register with email/username/password or OAuth (`Google`, `Apple`, `Facebook`, `Discord`, `Twitch`) and log in to receive a session. | P0 | `/settings/account` `[OBSERVED]`; `/login`, `/register` `[LOCKED]` |
| **FR-002** | Account Security & Session Control | Users can change password, edit email, enable 2FA, `Log Out on All Devices`, and close their account. | P0 | `/settings/account` `[OBSERVED]` |
| **FR-003** | Quick & Custom Matchmaking | Users can queue via quick time-control pills (`10 min`, `1 min`, `3 + 2`) or `Custom Challenge` (opponent type, variant, Bullet/Blitz/Rapid/Daily/Custom time, `Rated` toggle, `I play as` color when unrated, rating range `±25`..`±400`, `Open Challenges`, `Challenge Link`). | P0 | `/home`, `/play/online` `[OBSERVED]` |
| **FR-004** | Play a Friend | Logged-in users can search friends by username, pick from their Friends list, or share a `Challenge Link` to start a direct game. | P0 | `/play/online/friend` `[OBSERVED]` |
| **FR-005** | Interactive Chessboard & Preferences | Board supports drag-and-drop and click-to-move, legal move dots, last-move highlights, 40+ piece/board themes, coordinates (`None`/`Inside`/`Outside`), text/figurine notation, animation speeds, and sound themes. | P0 | `/play/computer` Settings Modal `[OBSERVED]` |
| **FR-006** | Chess Rules, Clocks & Move List | Server/engine enforces legal moves, castling, en passant, promotion, check/checkmate, stalemate, and draw rules; dual clocks count down per turn with increment; move list records SAN and per-ply time spent. | P0 | `/play/computer` `[OBSERVED]` & `[INFERRED]` |
| **FR-007** | In-Game Actions & Game Over | Players can resign, abort (on move 1), flip board, mute, download PGN/FEN, and (vs bots) undo/hint; Game Over modal displays result (`1-0`, `0-1`, `1/2-1/2`, `aborted`) and `Game Review` / `Rematch` / `New Game` actions. | P0 | `/play/computer` `[OBSERVED]` |
| **FR-008** | Game Storage & Archive | Completed games (PGN, final FEN, players, time control, result, move times) are persisted and listed in `/games/archive` and user profiles. | P0 | `/games/archive`, `/member/{username}` `[OBSERVED]` |
| **FR-009** | Per-Mode Ratings | System maintains separate ratings for `Rapid`, `Blitz`, `Bullet`, `Daily`, and `Puzzles` (plus `Puzzle Battle`), updating after rated games/puzzles. | P0 | `/home`, `/member/{username}` `[OBSERVED]` |
| **FR-010** | Member Profile & Stats | Profile displays username, display name, flair, country, bio, join date, online status, ratings with deltas, game history, awards, and clubs. | P0 | `/member/{username}` `[OBSERVED]` |
| **FR-011** | Play vs AI Bots | Users can play categorized bots (`New to Chess` to `Engine` / `Adaptive`) with configurable timer (`No Timer`, `1 min`..`60 min`) and personality dialogue. | P1 | `/play/computer` `[OBSERVED]` |
| **FR-012** | Rated & Daily Puzzles | Users solve tactical puzzles with move validation, timer, `Hint` (highlights piece, then plays move), `View Path`, rating updates, streaks, and daily date navigation. | P1 | `/puzzles/rated`, `/daily` `[OBSERVED]` |
| **FR-013** | Puzzle Rush | Users solve escalating puzzles in `3 min`, `5 min`, or `Survival` mode until time expires or 3 strikes occur; tracks `BEST TODAY` and `TOP SCORE`. | P1 | `/puzzles/rush` `[OBSERVED]` |
| **FR-014** | Lessons & Learning Path | Users follow a skill-tiered path (`Beginner`, `Intermediate`, `Advanced`) or filter the Lesson Library by category, level, theme, and instructor to complete interactive challenges. | P1 | `/learn`, `/lessons/all-lessons` `[OBSERVED]` |
| **FR-015** | Analysis Board & Board Editor | Users import PGN/FEN, set up custom positions (piece palette, side to move, castling rights `KQkq`), and view Stockfish multi-PV lines, eval bar, and Openings Explorer (`Explore`). | P1 | `/analysis` `[OBSERVED]` |
| **FR-016** | Post-Game Review | System computes per-player Accuracy %, Game Rating, move-by-move eval graph, phase breakdown (`Opening`, `Tactics`, `Strategy`, `Endgame`), and 11-tier move classifications (`Brilliant`..`Blunder`). | P1 | `/analysis/game/live/{id}/review` `[OBSERVED]` |
| **FR-017** | Friends, Messaging & Notifications | Users can search/invite friends, send direct messages, receive real-time notifications, and view friends-only leaderboards. | P1 | `/friends`, Sidebar `[OBSERVED]` |
| **FR-018** | Clubs & Forums | Users can join clubs (unlocking member-gated club chat), participate in club events/team matches, and post/upvote in 22 categorized forum topics. | P1 | `/clubs/home`, `/club/{slug}`, `/forum` `[OBSERVED]` |
| **FR-019** | Tournaments & Leaderboards | Users can join `Arena`, `Swiss`, and `Daily` tournaments (with rating caps & tie-breaks) and browse Global/Country/Friends leaderboards across 15 categories. | P1 | `/play/online/tournaments`, `/leaderboard` `[OBSERVED]` |
| **FR-020** | Support & Fair Play Reporting | Users can search 11 support categories and report suspected cheaters via username `(!)` modal, queuing games for automated/analyst review. | P1 | `/support`, `/cheating` `[OBSERVED]` |
| **FR-021** | Puzzle Battle, Variants, Watch, News & Leagues | Optional advanced features: 1v1 real-time Puzzle Battle, 15 chess variants, live ChessTV/event broadcasts, language-filtered news, and weekly 50-player Leagues. | P2 | `/puzzles/battle`, `/variants`, `/watch`, `/news`, `/leagues` `[OBSERVED]` |

---

## 5. Non-Functional Requirements `[INFERRED]`
- **NFR-001 (Real-Time Latency)**: Move delivery and clock synchronization over WebSockets should target `< 100ms` p95 server-to-client broadcast latency.
- **NFR-002 (Clock Accuracy)**: Server-authoritative clocks must account for network RTT/lag compensation to prevent false timeouts in Bullet (`1 min`, `30 sec`).
- **NFR-003 (Availability & Scalability)**: Matchmaking, WebSocket game servers, and Stockfish analysis workers must scale horizontally; target `99.9%` uptime for core play.
- **NFR-004 (Security)**: Password hashing (Argon2/bcrypt), optional 2FA (TOTP), CSRF/XSS protection on rich-text forum/club inputs, rate limiting on auth/matchmaking/reports.
- **NFR-005 (Accessibility & Responsiveness)**: Keyboard/screen-reader support (`/settings/accessibility`), responsive layout for desktop and mobile viewports.
- **NFR-006 (Ad-Free Clean UI)**: Zero ad scripts, trackers, or third-party ad iframes.

---

## 6. User Roles & Permissions
| Role | Capabilities | Evidence |
|---|---|---|
| **Guest (Unauthenticated)** | Browse public hubs, news, events, leaderboards; play bots/puzzles/analysis (with optional rate limits). Cannot save ranked ratings, join clubs, or message. | `[OBSERVED]` / `[INFERRED]` |
| **Registered User (Free)** | Play rated/unrated games, manage friends/messages, join clubs & tournaments, post in forums, track ratings & archive. (On Chess.com, daily limits apply to Game Review, Puzzle Rush, Lessons.) | `[OBSERVED]` |
| **Paid Member** *(if monetised)* | Unlimited Game Review, Puzzles, Lessons, Bots, Move Explanations, Advanced Stats. | `/membership` `[OBSERVED]` |
| **Club Leadership** (`Super Admin`, `Admin`, `Coordinator`) | Manage club settings, announcements, events/team matches, and club moderation. | `/club/{slug}` `[OBSERVED]` |
| **Tournament Director (TD)** | Create and manage tournaments, configure rating caps, tie-breaks, and rounds. | `/tournament/{slug}` `[OBSERVED]` |
| **Platform Moderator / Fair Play Analyst** | Review `(!)` cheat/abuse reports, close/ban accounts, void games, and adjust ratings. | `/cheating` `[OBSERVED]` |

---

## 7. User Journeys
All 10 end-to-end journeys (with alternate paths and error cases) are documented in `/requirements/04_USER_JOURNEYS.md`:
1. Registration & Onboarding · 2. Random-Opponent Game · 3. Game with a Friend · 4. Playing and Finishing a Game · 5. Puzzles · 6. Lessons · 7. Analysing a Finished Game · 8. Profile & Friends · 9. Tournaments & Clubs · 10. Account & Membership Settings.

---

## 8. UI Pages & Reusable Components `[INFERRED]`
- **Layout Shell**: `AppSidebar` (persistent nav + utility icons), `TopMobileBar`, `Footer`.
- **Core Chess Components**: `ChessBoard` (drag/click, premoves, legal dots, arrows, coordinates, themeable pieces/squares), `PlayerCard` (avatar, username, title, rating, flag, captured material), `GameClock` (turn-aware countdown), `MoveList` (SAN, ply times, navigation), `BoardSettingsModal`, `GameOverModal`.
- **Data & Social Components**: `RatingBadge`, `EvalBar`, `EvalGraph`, `MoveClassificationBadge` (11 tiers), `UserSearchPicker`, `RichTextEditor` (forums/posts), `LeaderboardTable`, `TournamentBracketOrStandings`.

---

## 9. Database Requirements
Full entity definitions, ER summary, and enums are in `/requirements/03_DB_ENTITIES.md`.
- **Core Entities**: `User`, `Credentials`, `Session`, `UserBoardPreferences`, `Rating`, `RatingHistory`, `TimeControl`, `GameChallenge`, `Game`, `Move`, `GameReview`, `BotCategory`, `Bot`, `Puzzle`, `PuzzleAttempt`, `PuzzleRushRun`, `Course`, `Lesson`, `LessonProgress`, `Opening`, `Tournament`, `TournamentPlayer`, `LeagueDivision`, `LeagueStanding`, `Friendship`, `Club`, `ClubMember`, `ForumCategory`, `ForumTopic`, `ForumPost`, `Message`, `Notification`, `Award`, `UserAward`, `ActivityPost`, `Article`, `BroadcastEvent`, `SubscriptionPlan`, `Subscription`, `Payment`, `ModerationReport`.
- **Recommended Indexes `[INFERRED]`**:
  - `games(white_user_id, played_at DESC)` and `games(black_user_id, played_at DESC)` for fast Game Archive & Profile history.
  - `moves(game_id, ply_number)` unique composite index.
  - `ratings(mode, rating DESC)` for global Leaderboards.
  - `puzzles(rating)` and `puzzles(daily_date)` for matchmaking puzzles by Elo and daily lookup.
  - `friendships(user_id, status)` and `club_members(club_id, role)`.
  - `game_challenges(status, time_control_id, is_rated)` for open seek matching.

---

## 10. Backend & API Requirements `[INFERRED]`
Modular services (or modular monolith for v1) exposing REST/JSON APIs:
- **Auth & Users**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout-all`, `GET/PATCH /api/users/me/settings`, `GET /api/users/:username`.
- **Play & Matchmaking**: `POST /api/challenges`, `GET /api/challenges/open`, `POST /api/challenges/:id/accept`, `GET /api/games/:id`, `GET /api/games/archive`.
- **Puzzles & Learn**: `GET /api/puzzles/next`, `GET /api/puzzles/daily`, `POST /api/puzzles/:id/attempt`, `POST /api/puzzles/rush`, `GET /api/lessons`, `POST /api/lessons/:id/progress`.
- **Analysis**: `POST /api/analysis/evaluate` (async job or client-side WASM), `POST /api/games/:id/review`, `GET /api/openings/explore`.
- **Social & Compete**: `GET/POST /api/friends`, `GET/POST /api/clubs`, `GET/POST /api/forums/topics`, `GET/POST /api/tournaments`, `POST /api/tournaments/:id/join`, `GET /api/leaderboards`.
- **Moderation**: `POST /api/reports`.

---

## 11. Real-Time & Multiplayer `[INFERRED]`
- **WebSocket Gateway**: Persistent bi-directional connections per active user for:
  - **Matchmaking**: Queue join/cancel, match-found push notification.
  - **Live Gameplay**: Move submission (`uci`/`san`), server validation, state broadcast (`fen`, `clock_w_ms`, `clock_b_ms`), draw offer/accept/decline, resign, abort, takeback, rematch, opponent disconnect/reconnect timers.
  - **Social & Live Events**: Direct friend challenge invites, unread notifications/messages, live tournament pairings, Puzzle Battle opponent score stream, broadcast board updates.
- **State Management**: Active game state held in fast in-memory store (e.g., Redis) during play and flushed to PostgreSQL upon game completion.

---

## 12. Chess Engine & Game Logic `[INFERRED]`
- **Move Validation & Rules**: Authoritative server-side chess rules engine (e.g., `python-chess`, `chess.js`, or Rust `shakmaty`) validating all moves, threefold repetition, 50-move rule, insufficient material, stalemate, and checkmate.
- **Bot & Analysis Engine**: Stockfish (server worker pool for Game Review & high-depth analysis; optional Stockfish.wasm in browser for instant client-side `/analysis` and low-latency bot play).
- **Rating System**: Glicko-2 (stores `rating`, `rating_deviation`, `volatility`) per time-control category and for Puzzles.

---

## 13. Security & Error Handling `[INFERRED]`
- **Auth**: Bcrypt/Argon2id passwords, HTTP-only Secure cookies or short-lived JWT + refresh tokens, TOTP 2FA, session revocation (`Log Out on All Devices`).
- **Input Validation**: Strict PGN/FEN sanitization, XSS sanitization on forum/club/bio HTML, server-side move legality checks (never trust client moves).
- **Rate Limiting**: Protect login, registration, challenge creation, and report endpoints.
- **Graceful Errors**: Structured JSON error codes (`INVALID_MOVE`, `CLOCK_EXPIRED`, `CHALLENGE_EXPIRED`, `QUOTA_EXCEEDED`, `FORBIDDEN`).

---

## 14. Membership & Payments *(Optional / P2)*
- If monetized without ads, Chess.com's observed model (`[OBSERVED]` on `/membership`) uses `Monthly` vs `Yearly` billing with a 7-day trial across `Gold`, `Platinum`, `Diamond`, and `Friends & Family` (2–6 seats), gating unlimited Puzzles, Lessons, Bots, Game Review, Move Explanations, and Advanced Stats.
- For our independent student/team platform, all core P0/P1 features can remain free and ad-free, keeping `SubscriptionPlan`/`Subscription`/`Payment` tables optional.

---

## 15. Admin & Moderation `[OBSERVED]` / `[INFERRED]`
- **Fair Play Pipeline**: User-submitted `(!)` reports + automated post-game statistical anomaly detection queue games for analyst review; confirmed violations trigger account closure, ongoing game forfeiture, and rating refunds (`[OBSERVED]` on `/cheating`).
- **Community Moderation**: Forum/club content reporting, mute/ban tools for club admins and platform moderators.

---

## 16. Implementation Priority (P0 / P1 / P2 Roadmap) `[INFERRED]`
- **Phase 1 — P0 (MVP)**: Auth & Profile, Chessboard + Settings, Live Matchmaking + Friend Challenges, Server Rules + Clocks, Game Archive, Glicko-2 Ratings.
- **Phase 2 — P1 (Complete Platform)**: Play vs Bots, Rated/Daily/Rush Puzzles, Lessons & Courses, Stockfish Analysis + Board Editor + Game Review, Friends/Messages/Notifications, Clubs & Forums, Arena/Swiss Tournaments & Leaderboards, Support & Fair Play Reporting.
- **Phase 3 — P2 (Advanced/Optional)**: Puzzle Battle, Chess Variants, Live Streaming/Event Broadcasts, News/Articles, Activity Feed, Weekly Leagues, Optional Subscriptions.

---

## 17. Unverified / Inaccessible Features
- **`/login` & `/register` `[LOCKED]`**: Redirected to `/home` because the browser session was authenticated; guest signup/login form fields and client-side error messages were not directly observed.
- **Live Human-vs-Human Gameplay Edge Cases `[UNVERIFIED]`**: Draw offer/accept/decline, live takeback requests, disconnect/abandonment grace countdown, live rating-delta modal, and in-game chat moderation were not executed against real human opponents to avoid disrupting live players.
- **Club Chat `[LOCKED]`**: Gated behind club membership (`"Join this club to view chat"`).
- **Paid Quotas `[LOCKED]`**: Unlimited Game Review, Puzzle Rush, and Lessons beyond free-tier daily limits.
- **Uninspected Secondary `/train` Sub-pages `[UNVERIFIED]`**: `/courses`, `/insights`, `/classroom`, `/endgames`, `/practice` were discovered on `/train` but not individually opened.

---

## 18. Open Questions & Assumptions `[INFERRED]`
1. **Monetisation**: Will our independent platform be 100% free (no paywalls) or adopt optional supporter tiers?
2. **Engine Hosting**: Should `/analysis` and low-level bots run client-side via Stockfish.wasm to minimize server compute costs, reserving server workers for async Game Review?
3. **Variant Scope**: Are non-standard variants (`/variants`) needed at all, or only Standard + Chess960?
4. **Guest Play**: Should guests be allowed to play unrated/bot games before registering, or require an account first?
