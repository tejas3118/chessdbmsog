# Shared Chrome & Home Dashboard

## Shared Navigation (`nav[aria-label="Main"]`) `[OBSERVED]`
- **Left Sidebar**:
  - Logo -> `/home`
  - Primary nav: `Play` (`/play`), `Puzzles` (`/puzzles`), `Learn` (`/learn`), `Train` (`/train`), `Watch` (`/watch`), `Community` (`/community`), `Other` (`/other`), `Year in Chess` (`/year-in-chess`), `Free Trial` (`/membership?c=navbar` - paid upsell).
  - Utility / User controls: `Search` (expandable), Profile link (`/member/{username}`), Quick action buttons: `Friends`, `Messages/Play`, `Notifications`, `Settings`.
- **Footer (`contentinfo`)**:
  - Links: `Support` (`/support`), `Language` (selector), `About` (`/about`), `Students` (`/students`), `Jobs` (`/jobs`), `Developers` (`/club/chess-com-developer-community`), `User Agreement` (`/legal/user-agreement`), `Privacy Policy` (`/legal/privacy`), `Privacy Settings` (`/legal/privacy#privacy_settings`), `Cheating & Fair Play` (`/cheating`), `Partners` (`/partners`), `Compliance` (`/legal/compliance`), Copyright.
  - App/Social links: iOS (`/play/apps/ios`), Android (`/play/apps/android`), social media links.

## Home Dashboard (`/home`) `[OBSERVED]`
*(Layout note: Ad iframe slot present in main column on Chess.com; out of scope for our ad-free platform.)*

| Feature | Purpose | User actions | System behaviour | Inputs | Outputs | Dependencies | Priority | Access | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| Profile & Streak Header | Show user identity & daily engagement streak | View profile | Displays avatar, username, streak days | User session | Avatar, username, streak count | User, Profile | P1 | Logged-in | `[OBSERVED]` |
| Quick Play Card | Fast entry into live or friend games | Click time control pill (`10 min`, `1 min`, `3 + 2`) or `Start Game` / mode links | Starts matchmaking or navigates to `/play/online`, tournaments, coach, friend | Time control selection | Matchmaking queue or mode page | Play, Matchmaking | P0 | Logged-in | `[OBSERVED]` |
| Training / Daily Cards | Surface next puzzle, lesson, bot, and daily puzzle | Click `Solve Puzzles`, `Next Lesson`, `Play Bots`, `Solve Daily Puzzle` | Routes to respective training/bot/puzzle page with user's next item | User progress | Next lesson title, recommended bot, daily puzzle title | Puzzles, Lessons, Bots | P1 | Logged-in | `[OBSERVED]` |
| Recent Games List | Quick access to recent games & analysis | Click game row or `Review` / `View All Games` | Lists recent games with accuracy % and links to `/analysis/game/live/{id}` | User ID | Recent games, accuracy scores, result | Game, Analysis | P0 | Logged-in | `[OBSERVED]` |
| Stats Summary | Snapshot of user ratings & activity totals | View stats | Displays totals (`Games`, `Puzzles`, `Lessons`) and ratings (`Rapid`, `Blitz`, `Daily`, `Bullet`, `Puzzles`) | User ID | Counts and ratings per mode | Rating, Progress | P0 | Logged-in | `[OBSERVED]` |
| Leagues & Friends Widget | Social & competitive snapshot | Click `Play a Friend`, view league rank | Shows current league name & rank (`Legend League #28`), friends list, `Recommended Match` | User ID | League rank, friend list | League, Friendship | P1 | Logged-in | `[OBSERVED]` |
| Activity Feed | Social posts from friends/user | Click `Create a post`, read feed | Displays friend posts with timestamps | User ID, Friendships | Feed items | ActivityPost, Friendship | P2 | Logged-in | `[OBSERVED]` |
| Live on ChessTV | Embedded live stream preview | Watch stream | Embeds live stream on `/home` | Active stream | Video player | Watch / Streaming | P2 | Logged-in | `[OBSERVED]` |
