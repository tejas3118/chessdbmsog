# Play Section & Chess Gameplay Deep-Dive

## 1. Play Modes & Matchmaking (`/play`, `/play/online`, `/play/online/friend`, `/play/computer`, `/variants`)

| Feature | Purpose | User actions | System behaviour | Inputs | Outputs | Dependencies | Priority | Access | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| Play Hub (`/play`) | Central router for all play modes | Select mode card (`Play Online`, `Play Bots`, `Play Coach`, `Play a Friend`, `Tournaments`, `Chess Variants`) or `Game History` / `Leaderboard` | Navigates to selected mode or history/leaderboard | Mode selection | Target mode page | Navigation | P0 | Public/Shared | `[OBSERVED]` |
| Play Online Lobby (`/play/online`) | Live matchmaking & quick start | Select time control (`10 min (Rapid)`), click `Start Game`, switch tabs (`New Game`, `Games`, `Players`) | Displays board with top/bottom player cards & clocks, live platform counters (`PLAYING`, `GAMES TODAY`), queues user on `Start Game` | Time control, user rating | Matchmaking queue, live game | Matchmaking, Rating, Clock | P0 | Public/Shared | `[OBSERVED]` |
| Custom Challenge (`/play/online` -> `Custom Challenge`) | Granular game creation & seeking | Choose opponent (`Random`/`Friend`/`Search`), game type (`Standard`, `Chess960`, `Bughouse`, `Custom Position/Odds`, `3 Check`, `Crazyhouse`, `King of the Hill`, `4 Player Chess`, `More Variants`, `Classroom`), time control (`Bullet`: `1m`, `1+1`, `2+1`, `30s`, `20s+1`; `Blitz`: `3m`, `3+2`, `5m`, `5+3`; `Rapid`: `10m`, `10+5`, `15+10`, `20m`, `30m`, `60m`; `Daily`: `1d`..`14d`; `Custom`: min/sec/inc), `Rated` toggle, `I play as` (`White`/`Random`/`Black` — only when unrated), `Rating Range` (`Any`, `±25`..`±400`), or `Challenge Link` / `Open Challenges` | Filters matchmaking pool or generates shareable challenge link; hides color selector when `Rated` is checked | Challenge params | Seek in pool or shareable URL | Matchmaking, Rating | P0 | Public/Shared | `[OBSERVED]` |
| Play a Friend (`/play/online/friend`) | Direct challenge to a friend | Search by username or pick from Friends list | Displays friends with avatar, username, rating, membership badge; sends direct challenge | Target user ID, game settings | Direct challenge invite | Friendship, Notifications | P0 | Logged-in | `[OBSERVED]` |
| Play Bots (`/play/computer`) | Play against AI bots | Pick bot from categories (`New to Chess`, `Beginner`, `Intermediate`, `Advanced`, `Master`, `Adaptive`, `Athletes`, `Musicians`, `Creators`, `Top Players`, `Personalities`, `Visualization`, `Engine`), set Timer (`No Timer`, `1 min`..`60 min`) & Variant (`Standard`) | Displays bot card (name, avatar, Elo, quote), seasonal event milestones (`Endgame Heroes`), starts bot game | Bot ID, time control, variant | Active bot game | Chess Engine, Bot | P1 | Public/Shared | `[OBSERVED]` |
| Chess Variants (`/variants`) | Browse & launch non-standard chess | Select variant (`Trap Door`, `4 Player Chess`, `Spell Chess`, `Fog Of War`, `Atomic`, `Chaturaji`, `Giveaway`, `Crazyhouse`, `Duck Chess`, `Setup Chess`, `Horde`, `Doubles - Bughouse`, `Chess With Checkers`, `4P Giveaway`, `Self Partnering`) | Displays variant cards with live player counts | Variant selection | Variant lobby | Variant Engine | P2 | Public/Shared | `[OBSERVED]` |

---

## 2. Chess Gameplay Deep-Dive (Verified via Bot Game on `/play/computer`) `[OBSERVED]`

- **Board Interaction (`<wc-chess-board>`)**:
  - Pieces rendered with square coordinates (`square-<file><rank>`).
  - Clicking a piece highlights the origin square and renders legal-move dot indicators (`hint`) on valid destination squares.
  - Supports `Drag or click`, `Click squares`, or `Drag pieces` move methods.
- **Board & Audio Settings Modal**:
  - *Piece themes* (40+ e.g., `Neo`, `Wood`, `Glass`, `Blindfold`, `3D - Staunton`, `Real 3D`).
  - *Board themes* (40+ e.g., `Green`, `Wood`, `Glass`, `Brown`, `Icy Sea`).
  - *Coordinates*: `None` | `Inside` | `Outside`.
  - *Piece Notation*: `Text` | `Figurine`.
  - *Move Classification Style*: `Default` | `Traditional`.
  - *Piece Animations*: `None` | `Slow` | `Medium (default)` | `Fast` | `Natural` | `Arcade` | `Dynamic`.
  - *Toggles*: `Highlight Last Move`, `Play Sounds`, `Show Legal Moves`, `White Always on Bottom`.
  - *Sound Themes*: `Default`, `Nature`, `Metal`, `Marble`, `Space`, `Beat`, `Silly`, `Lolz`, `Newspaper`, `Pebbles`, `Chess The Musical`, etc.
- **Clocks**:
  - Separate countdowns per player (`9:58` vs `9:25`) active during each player's turn.
- **Move List & Notation**:
  - `wc-simple-move-list` displays move numbers, SAN notation, and per-ply time spent (e.g., `1. e4 c5 31.7s 2.0s`).
- **In-Game Controls**:
  - `Resign`, `Undo` (takeback in bot/casual games), `Show Hint` (highlights suggested move + SVG arrow), `Download` (PGN/FEN), `Flip Board`, `Settings`, `Mute`.
  - Bot speech bubble reacts at start and mid-game.
- **Game Over / Result Screen**:
  - Resigning on move 1 triggers `"Game Aborted"` modal (`0-1` result shown in sidebar) with `New Game`, `Game Review`, `New Bot`, `Rematch` actions.
- **Unverified in Live Human Play** `[UNVERIFIED]`:
  - Live human-vs-human draw offer/accept/decline, abort window, disconnect/abandonment countdown, rating delta popup, and in-game chat moderation/report flow were not executed to avoid disrupting real players.
