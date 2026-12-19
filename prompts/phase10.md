Phase 10 only.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/social_community.md, and the friendships/notifications/messages tables.

SERVER
- Friends: GET /api/friends (accepted, with online flag from active sockets), GET /api/friends/requests, POST /api/friends/request {username}, POST /api/friends/:id/accept|decline, DELETE /api/friends/:userId. Rules: no self/banned; re-request after decline allowed once per 24h; if B already requested A, requesting B auto-accepts.
- GET /api/users/search?q= (prefix on username, max 10, excludes banned/closed).
- Friend challenge: reuse POST /api/challenges with target_user_id, require friendship; target gets a notification and socket event "challenge:received" (Accept/Decline).
- notificationService inserts rows and pushes "notification:new" to room user:{id}. Types: friend_request, friend_accepted, challenge_received, message_received. GET /api/notifications, POST /api/notifications/read, unread count.
- Messages: GET /api/messages/:username (paginated, marks read), POST /api/messages {recipient, body<=1000}; friends only; rate limit 30/min; stored raw, rendered as text.
CLIENT
- /friends (list with online dot, requests tab, add by username search, Challenge button, copy friend link), notification bell with unread badge and dropdown, DM drawer, toast when a friend challenge arrives.

TESTS: reverse/duplicate requests; auto-accept; non-friends cannot message or challenge; unread counts; HTML in a message is shown as text.

DONE WHEN: two browsers can become friends, chat, and one challenges the other into a live game. Update docs/PROGRESS.md. 