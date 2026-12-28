You are a senior front-end developer. Redesign the ChessDB dashboard layout using the attached screenshots. Image 1 is our ChessDB, image 2 is Chess.com. Follow image 2's layout and visual hierarchy, but do not copy its logo, icons, artwork or bot characters. Do not add ads, merchandise or Free Trial items.

RULES
- Front end only. Do not change the backend, database, authentication, APIs or chess logic.
- Keep every existing feature and route. Reuse existing components. No rebuild or unnecessary dependencies.
- No fake data. Anything without a working backend is shown disabled as "Coming soon".

FIRST
Inspect the dashboard files, routes and available data. List the files you will change, then continue.

CHANGES
1. Header: replace the large "Welcome back, Bob" card with a slim row. Left: avatar, username, country flag. Right: flame icon and daily streak. Remove "powered by SQLite".
2. Hero panel: make one full-width panel with four equal-height columns:
   a. Play Online: time controls ordered 10 min, 1 min, 3+2 (selected one has a green outline), a large Start Game button, then stacked icon buttons for Play Online, Tournaments, Play Coach and Play a Friend.
   b. Puzzles: large board preview, rating, streak, Solve Puzzles.
   c. Lessons: large board preview, lesson title, Next Lesson.
   d. Bots: large board preview, bot name and rating, Play Bots.
   Boards fill the column width (about 300px on desktop, up from about 190px).
3. Ratings: replace the four tall stacked cards with one compact row of Rapid, Blitz, Bullet and Puzzle below the hero. Keep the rating changes.
4. Puzzles card: remove the old separate card, since it now lives in the hero.
5. Sidebar: group into Play, Puzzles, Learn, Train, Watch, Community, Other. Keep Home reachable. Put Analysis under Train; Friends, Clubs and Leaderboard under Community; Archive under Other. Move Search to the bottom above the username. Use larger, colorful, original icons and replace the emoji bell with a matching icon. Keep Settings, Log out and the collapse button.
6. Recent games: move below the ratings at full width. Replace the stacked "1 / 0" and +/- with a clear Win, Loss or Draw badge. Remove the single-letter boxes beside names. Keep Review, download, moves, date and Full Archive.
7. Style: use a slightly lighter warm charcoal background, green and cream chess boards instead of brown, raised buttons with a subtle shadow and hover state, and equal gaps between all panels.
8. Responsive: four hero columns on wide screens, two on tablet, one on mobile. No horizontal page scrolling.

FINISH
Run the app, test every link and button, and check all three screen sizes and the console. Keep the dev server running and give me the exact localhost link from the terminal, after confirming the page loads. List changed files, "Coming soon" items and any remaining issues.

