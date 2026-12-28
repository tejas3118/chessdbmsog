Follow PROJECT_RULES.md. Task: prepare the database for new features. No UI changes.

1. Read the existing migrations and repositories first.
2. Add only what is missing, in a new numbered migration:
   - user: avatar, join date
   - user settings: sound on/off, volume, premove, auto-queen
   - club: emblem
   - club_messages: club, sender, text, time
3. Keep it in 3NF with primary keys, foreign keys and suitable defaults.
4. Show me the SQL and wait for my OK before running it.
5. Update the affected files in docs/ (ER diagram, relational model, normalization, schema notes).

Done when:
- The migration runs on the current database and existing data is still there.
- It also runs on a fresh database.
- Existing tests pass.