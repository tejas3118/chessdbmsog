Follow PROJECT_RULES.md. Task: fix these 6 bugs only. No redesign and no new features.

1. /favicon.ico returns 404.
   Fix: add a simple chess-piece SVG favicon and link it in client/index.html.

2. /play and /friends keep requesting the same data every few seconds.
   Fix: request /api/challenges/time-controls once per page load. Update open challenges, friends and friend requests with Socket.IO events. Add the server events if missing. Remove the polling timers.

3. /member/:username shows "My Clubs" on other users' profiles.
   Fix: "My Clubs" on my own profile, "<username>'s Clubs" on others.

4. /login and /register: autofill turns inputs light blue, and /register has an extra scrollbar.
   Fix: :-webkit-autofill styles matching the dark theme; remove the cause of the scrollbar, don't just hide overflow.

5. /clubs, /admin/reports, /admin/users: browser warns that form fields lack id or name.
   Fix: give every input and select a unique id, a name and a label.

6. The first login sometimes returns 502.
   First find the cause (check client/vite.config.js and server/src/index.js). Fix only if you can confirm it, otherwise report what you found.

Done when:
- No favicon 404 in the Network tab.
- No repeated requests while idle on /play and /friends.
- A friend request and a new challenge appear without refreshing.
- Another user's profile shows their name in the clubs heading.
- No form field warnings on the three pages.
- Existing tests pass.