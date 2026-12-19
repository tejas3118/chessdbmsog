Phase 4 only: Express API foundation + authentication. No UI, no websockets.
Read PROJECT_RULES.md, docs/PROGRESS.md, and the users/staff_profiles/sessions/user_preferences/ratings tables in the migrations. In server: npm i express cors helmet cookie-parser express-rate-limit zod; dev: supertest.

BUILD
- src/app.js (exports app, for tests) and src/index.js (listens on PORT). Middleware: helmet, cors(origin=CLIENT_ORIGIN, credentials), cookie-parser, JSON limit 100kb, request logger that never logs cookies/bodies/passwords, one central error handler using the PROJECT_RULES error format. Layers: routes -> services -> repositories (SQL only).
- Sessions: token = crypto.randomBytes(32).toString('base64url'); store ONLY HMAC-SHA256(token, SESSION_SECRET) in sessions.token_hash; cookie "sid" httpOnly, sameSite=lax, secure only in production, maxAge=SESSION_TTL_DAYS. Middleware requireAuth (rejects missing/expired/revoked session and non-active accounts; updates last_online_at at most once a minute) and requireRole('moderator'|'admin') (admin passes moderator checks).
- Endpoints (zod-validated):
  GET /api/health
  POST /api/auth/register {username 3-20 [A-Za-z0-9_], email, password >=8 with a letter and a number, display_name?, skill_level? beginner|intermediate|advanced -> starting rating 800|1200|1600 on bullet/blitz/rapid via the existing default rows}. 409 with distinct codes for duplicate username / email. Logs the user in.
  POST /api/auth/login {usernameOrEmail, password}: same generic 401 for unknown user and wrong password; banned/closed accounts rejected.
  POST /api/auth/logout; POST /api/auth/logout-all
  GET /api/users/me (user + ratings + preferences, never password_hash)
  PATCH /api/users/me {display_name, country_code, bio}
  PATCH /api/users/me/preferences
  PATCH /api/users/me/password {currentPassword,newPassword}: revokes other sessions
  PATCH /api/users/me/email {newEmail, password}
  DELETE /api/users/me {password}: sets account_status='closed' and revokes all sessions (soft close)
  GET /api/users/:username: PUBLIC profile (no email/role), ratings, stats from view v_user_game_stats; increments profile_views when the viewer is not the owner; 404 if missing or closed.
- Rate limit: register/login 10 per 15 min per IP.

TESTS (vitest + supertest, temp DB per run): register sets cookie and /me works; duplicate username and email give 409; wrong password and unknown user give identical 401; logout-all kills a second session; banned user cannot log in; password_hash never appears in any response; stored token_hash differs from cookie value; SQL-injection string in login is just a failed login; requireRole gives 403 to a normal user; skill_level seeds the rating; closed account cannot log in.

DONE WHEN (show output): `npm test` green, `npm run dev` starts, and 4 real request/response examples (register, login, me, logout). Update docs/PROGRESS.md. Do not start phase 5.