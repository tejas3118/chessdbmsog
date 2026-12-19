Phase 3 only: syllabus Module 3 as runnable SQL + demos + docs. No routes, no UI.
Read PROJECT_RULES.md, docs/PROGRESS.md, docs/SYLLABUS_MAP.md, the migrations and the seeds.

1. docs/SAMPLE_QUERIES.sql: 30 numbered queries on the seed, each with a comment "-- Q: <viva question>", grouped under these headings: DDL and data types; basic query structure; set operations (UNION, INTERSECT, EXCEPT); NULL handling (IS NULL, COALESCE, three-valued logic example); aggregates (GROUP BY, HAVING); nested subqueries (IN, EXISTS, NOT EXISTS, correlated, scalar, derived table); database modification (INSERT..SELECT, UPDATE with subquery, DELETE with cascade); views (create, query, why some views are not updatable); window functions (RANK, LAG) and a CTE. Script `npm run db:queries` runs them in a transaction that is ROLLED BACK at the end, prints rows returned per query, and exits non-zero on any error.
2. docs/INTEGRITY_DEMOS.sql + test: statements that MUST fail (NOT NULL, UNIQUE, CHECK, FK, composite FK, trigger RAISE). A vitest test asserts each fails with the expected error text.
3. Index demo: server/scripts/demo-index.js builds a TEMP DB with 100k generated games rows, runs 2 queries with EXPLAIN QUERY PLAN + timing before and after CREATE INDEX, and prints a before/after table. Never touch the real DB.
4. Triggers: docs/TRIGGERS.md explaining all 3 triggers (event, timing, action, why) with a demo statement and its observed effect for each.
5. docs/AUTHORIZATION.sql: illustrative MySQL/PostgreSQL script (GRANT/REVOKE, roles app_player, app_moderator, app_admin, with column-level and view-based restriction). State at the top that SQLite has no DCL and that our app enforces the same rules with users.role + requireRole middleware (added in phase 4).
6. docs/TRANSACTIONS_CONCURRENCY.md with these sections, each with a worked example from our chess domain:
   a) ACID, one property each, mapped to our "finish a rated game" transaction (update games, 2 ratings, 2 rating_history).
   b) Transaction life cycle: Mermaid state diagram (active, partially committed, committed, failed, aborted, terminated).
   c) Serializability: a schedule table of two transactions both updating two ratings; precedence graph (Mermaid), one conflict-serializable schedule and one not, with the reasoning.
   d) Lock-based protocols: shared/exclusive locks, 2PL, strict 2PL; how SQLite does it (database-level locks, WAL, BEGIN IMMEDIATE, SQLITE_BUSY with retry).
   e) Timestamp-based protocol: TS(T), read/write rules, Thomas write rule, a worked table of 3 transactions.
   f) Validation-based (optimistic): read, validation, write phases; our implementation: UPDATE ratings SET ..., version=version+1 WHERE user_id=? AND category=? AND version=? and retry when 0 rows changed.
   g) Deadlock: wait-for graph example, prevention with wait-die and wound-wait (compare in a table), detection vs prevention, and how we avoid deadlocks in code: always update the two ratings in ascending user_id order.
7. Scripts (print clear PASS/FAIL lines):
   - server/scripts/demo-acid.js (`npm run demo:acid`): commit case; atomicity (force the 3rd statement to fail, show everything rolled back); consistency (CHECK violation rolls back); isolation note; durability note (WAL).
   - server/scripts/demo-concurrency.js (`npm run demo:concurrency`): TEMP DB file, two better-sqlite3 connections interleaved manually: (i) naive read-modify-write loses an update (show wrong final value); (ii) fixed with BEGIN IMMEDIATE (second connection gets SQLITE_BUSY, retries, correct value); (iii) fixed with the version-column validation (second UPDATE changes 0 rows, retries, correct value).
8. Update docs/SYLLABUS_MAP.md: replace every "TODO (phase 3)" with the real file + section. Add a check script `npm run docs:check-map` that fails if any syllabus row has an empty or TODO "Where" cell or points to a file that does not exist.

DONE WHEN (show output): db:queries, demo:acid, demo:concurrency, demo:index, docs:check-map and npm test all pass. Update docs/PROGRESS.md. Do not start phase 4.