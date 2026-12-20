Phase 15 only.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/account_membership_support.md (fair play part), and the reports/staff_profiles tables.

SERVER
- POST /api/reports {reported_username, reason, details, game_id?}: cannot report yourself, max 5 reports per reporter per day.
- requireRole('moderator'): GET /api/admin/reports?status=; POST /api/admin/reports/:id/resolve {action: dismiss|warn|ban}. 'ban' = ONE transaction: account_status='banned', revoke all sessions, abort their active games (no rating change), mark the report actioned with reviewed_by/reviewed_at. Disconnect their live sockets.
- requireRole('admin'): GET /api/admin/stats, all SQL aggregates: users registered per day (30 days), games per day by time class, active users in the last 24h, average game length by time class, white win % vs black win %, top 10 most active players, most common termination reasons, rating distribution in buckets of 100, puzzle success rate by theme, bot games vs human games. Also GET /api/admin/users?q= and POST /api/admin/users/:id/role {role} (admin only; keeps staff_profiles in sync inside one transaction; cannot demote yourself).
CLIENT
- "Report" button on profiles and finished games (modal with reasons); /admin/reports queue; /admin/stats dashboard with simple charts and tables; /admin/users. Hide admin links from normal users; the server enforces roles regardless.

TESTS: normal users get 403 on admin routes; moderator cannot open admin-only routes; banning kills sessions and aborts active games; report limits; stats endpoints match hand-computed numbers on the seed.

DONE WHEN: all flows work in the browser. Update docs/PROGRESS.md. Do not start phase 16.