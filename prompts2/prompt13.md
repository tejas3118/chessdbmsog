Redesign the existing profile page (/member/:username) to match the Chess.com screenshots. My current page is the localhost screenshot.

LIMITS: Low quota. Open only the profile component, its styles and the data calls it uses. No project-wide scan, long plan, refactor, new dependencies or browser-agent testing. Front end only. Reuse existing data and components. No fake data, ads or Chess.com logos or assets. Don't copy names or text from screenshots. Missing features show "Soon".

Work in this order; keep the app runnable after each step:
1. Header card: large square avatar, username, flag, display name, bio/status, joined date, friends, views, online state, Edit Profile (own profile only). Tabs below: Overview, Games, Stats, Posts, Friends, Awards, Clubs, with green underline on the active one.
2. Overview, two columns. Main: Rapid, Blitz, Bullet cards (icon, rating, change, small line chart from existing history), then Game History (time, both players with rating and flag, result badge, accuracy, moves, date, Review), See More. Right: Friends avatar grid, Awards.
3. Games tab: reuse the game history. Stats tab: table of Rapid, Blitz, Bullet, Puzzle with rating and change, plus current streak, longest streak, average game length and top opening.
4. Friends and Clubs tabs: reuse existing data. Posts and Awards: "Soon" unless already built.

STYLE: same dark theme and sidebar, compact cards, stacked columns on mobile.

FINISH: run one build check, start the dev server, and give the exact localhost profile link from the terminal. Reply in under 8 lines. If quota is running low, stop after the current step, keep the app working and give the link.