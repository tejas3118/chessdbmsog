Follow PROJECT_RULES.md. Task: improve social pages using the columns and club_messages table from migration 005.

1. Profile: avatar, join date, online status, and Add Friend / Message / Challenge on other users (only actions that already exist).
2. Friends: search box and avatars.
3. Leaderboard: avatars, country flags (flag-icons library), player search, "Your Rank" row.
4. Clubs: emblem, and a chat tab for members only, checked on the server, 500 characters max, live through Socket.IO.
5. Where there is no avatar or emblem, show a letter placeholder.

Done when:
- Two accounts in the same club can chat live.
- A non-member cannot read or send messages.
- Existing tests pass.