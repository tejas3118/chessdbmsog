Purpose: Maps every DBMS syllabus topic (Modules 1, 2, and 3) to concrete files and sections in the ChessDB repository.
Serves as a quick-reference index for project reviews and viva preparation.

| Module | Topic | Where Demonstrated (File + Section) |
|---|---|---|
| Module 1 | Purpose of database system | [README.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/README.md) (Description); replaces flat/ad-hoc game storage with persistent, constraint-checked relational data |
| Module 1 | Data abstraction & views of data | [001_core.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/src/db/migrations/001_core.sql) (`v_user_game_stats`, `v_leaderboard` = view level; tables = logical; SQLite file = physical) |
| Module 1 | Database languages (DDL, DML, DCL, TCL) | DDL: `server/src/db/migrations/*.sql`; DML: `seed_reference.js`, `seed_dev.js`; DCL: app-level `users.role` + `staff_profiles` (SQLite has no `GRANT`); TCL: `db.transaction()` in `migrate.js`, `seed_dev.js` |
| Module 1 | Database engine | SQLite via `better-sqlite3` in [connection.js](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/src/db/connection.js) (`WAL` mode + `foreign_keys=ON`) |
| Module 1 | Three-schema architecture | External: `v_user_game_stats`, `v_leaderboard` & future API DTOs; Conceptual: 30 normalized tables in `migrations/`; Internal: `server/data/chess.db` + B-tree indexes |
| Module 1 | Users and administrators | `users.role` (`user`, `moderator`, `admin`), `staff_profiles` in [001_core.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/src/db/migrations/001_core.sql) |
| Module 1 | Evolution of data models | Relational model chosen over hierarchical/network/NoSQL for strict FK/CHECK integrity across games, moves, ratings, and tournaments ([RELATIONAL_MODEL.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_MODEL.md)) |
| Module 1 | Structure of relational DB | Relations, tuples, attributes, and domains in [RELATIONAL_MODEL.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_MODEL.md) |
| Module 1 | Codd's Rule 0 (Foundation) | Meets: SQLite manages all data relationally via SQL |
| Module 1 | Codd's Rule 1 (Information) | Meets: all data (including `schema_migrations`) stored as values in tables |
| Module 1 | Codd's Rule 2 (Guaranteed Access) | Meets: every atomic value accessible via `(table, PK, column)` |
| Module 1 | Codd's Rule 3 (Systematic NULLs) | Meets: SQLite distinguishes `NULL` from `0`/`''` (`title`, `ended_at`, `bot_id`) |
| Module 1 | Codd's Rule 4 (Active Online Catalog) | Meets: `sqlite_master` & `PRAGMA table_info()` queried via SQL (used in `seed.js`/`check.js`) |
| Module 1 | Codd's Rule 5 (Comprehensive Data Sublanguage) | Meets: SQLite SQL supports DDL, DML, views, integrity constraints, and transactions |
| Module 1 | Codd's Rule 6 (View Updating) | Partial: SQLite views (`v_leaderboard`) are read-only unless `INSTEAD OF` triggers are added |
| Module 1 | Codd's Rule 7 (High-level Insert/Update/Delete) | Meets: set-oriented `INSERT`, `UPDATE`, `DELETE` in seeds and migrations |
| Module 1 | Codd's Rule 8 (Physical Data Independence) | Meets: indexes (`idx_games_*`) and `WAL` mode can change without altering SQL queries |
| Module 1 | Codd's Rule 9 (Logical Data Independence) | Partial: views (`v_user_game_stats`) shield queries from schema changes; base table splits still affect repositories |
| Module 1 | Codd's Rule 10 (Integrity Independence) | Meets: `CHECK`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, and triggers live in `migrations/*.sql` |
| Module 1 | Codd's Rule 11 (Distribution Independence) | Not met: SQLite is a single-node embedded database |
| Module 1 | Codd's Rule 12 (Nonsubversion Rule) | Meets: no low-level record API bypasses `CHECK` or `FOREIGN KEY` constraints |
| Module 1 | Schema, keys, schema diagrams | [RELATIONAL_MODEL.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_MODEL.md) (Relation Schemas + Keys) & [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) |
| Module 1 | Relational query languages | [RELATIONAL_ALGEBRA.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_ALGEBRA.md) (Procedural vs. Declarative + TRC) |
| Module 1 | Relational algebra (fundamental & extended) | [RELATIONAL_ALGEBRA.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_ALGEBRA.md) (Q1–Q14: $\sigma, \pi, \rho, \cup, -, \cap, \times, \bowtie, \bowtie_\theta, \text{⟕}, \gamma, \leftarrow, \div$) |
| Module 2 | Database design process | `requirements/03_DB_ENTITIES.md` -> [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) -> [RELATIONAL_MODEL.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/RELATIONAL_MODEL.md) -> `migrations/*.sql` |
| Module 2 | ER model & complex attributes | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (ER Concepts: simple, composite, multivalued, derived) |
| Module 2 | Mapping cardinality & types of attributes | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (1:1, 1:N, N:M; total/partial participation) |
| Module 2 | Removing redundant attributes | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (Removed stored W/D/L counters in favor of `v_user_game_stats`) |
| Module 2 | Reducing ER to relational schemas | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (6-step reduction summary) |
| Module 2 | Specialization, generalization, aggregation | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (`staff_profiles`, `games` human/bot, `tournament_players` -> `tournament_games`) |
| Module 2 | ER design issues | [ER_DIAGRAM.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/ER_DIAGRAM.md) (Entity vs. Attribute & Entity vs. Relationship) |
| Module 2 | Atomic domain & 1NF, 2NF, 3NF, BCNF | [NORMALIZATION.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/NORMALIZATION.md) (6-table analysis + 4 lossless walkthroughs) |
| Module 2 | Denormalization advantages | [NORMALIZATION.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/NORMALIZATION.md) (Deliberate Denormalizations table) |
| Module 3 | Advanced SQL (joins, subqueries, CTEs, window functions) | [SAMPLE_QUERIES.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/SAMPLE_QUERIES.sql) (Q1–Q30: set ops, NULLs, aggregates, nested subqueries, `RANK`, `LAG`, CTEs) |
| Module 3 | Views, triggers, and integrity assertions | [SAMPLE_QUERIES.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/SAMPLE_QUERIES.sql) (Q24–Q26), [TRIGGERS.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/TRIGGERS.md), [INTEGRITY_DEMOS.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/INTEGRITY_DEMOS.sql) & [integrity.test.js](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/tests/integrity.test.js) |
| Module 3 | Authorization & DCL (`GRANT`/`REVOKE`) | [AUTHORIZATION.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/AUTHORIZATION.sql) (illustrative roles `app_player`, `app_moderator`, `app_admin` + app-layer note) |
| Module 3 | Transactions, ACID, concurrency control & locking | [TRANSACTIONS_CONCURRENCY.md](file:///c:/chesscom%20clone%20dbms/chessdbmsog/docs/TRANSACTIONS_CONCURRENCY.md) (sections a–g), [demo-acid.js](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/scripts/demo-acid.js), [demo-concurrency.js](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/scripts/demo-concurrency.js) |
| Module 3 | Indexing & query execution plans (`EXPLAIN QUERY PLAN`) | [001_core.sql](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/src/db/migrations/001_core.sql) (indexes) & [demo-index.js](file:///c:/chesscom%20clone%20dbms/chessdbmsog/server/scripts/demo-index.js) (100k-row before/after benchmark) |
