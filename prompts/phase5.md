Phase 5 only: React app shell + auth screens. No chess logic.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/home.md, requirements/02_FEATURES/account_membership_support.md (layout ideas only).

BUILD in client/ (Vite + React + React Router; Tailwind or plain CSS variables, follow the current official setup docs):
- vite.config: dev port 5173; proxy "/api" and "/socket.io" (ws:true) to http://localhost:4000. Client has no .env.
- Own brand: name "ChessDB", simple wordmark, dark theme, green accent. Do NOT copy chess.com logos/assets.
- Layout: left sidebar (Home, Play, Puzzles, Community, Profile, Settings; unbuilt items visible but disabled with a "Soon" badge), top bar with user menu, collapses on mobile.
- src/api/client.js: fetch wrapper (credentials:"include", JSON, throws the server's {error:{code,message}}). AuthContext loads /api/users/me at startup (exposes user, login, register, logout). ProtectedRoute.
- Pages: Login; Register (username, email, password, optional skill level; inline validation matching server rules; shows server errors like "username taken"); Home (greeting, streak, the user's ratings per category, placeholder cards for Play/Puzzles); Profile /member/:username (ratings, W/D/L stats from the API, 404 state); Settings with tabs: Profile (display name, country, bio), Board (preferences saved via the API, with a placeholder preview), Account (change password, change email, "Log out on all devices", close account with password confirm).
- Loading, error and empty states everywhere; labelled, keyboard-accessible forms.

DONE WHEN: with the server running, a new user can register, land on Home, edit settings, log out and log back in; `npm run build` passes in client/. Add run instructions for server and client to README.md. Update docs/PROGRESS.md. 