Purpose: Explains transactions, ACID properties, serializability, locking, timestamps, optimistic validation, and deadlock handling.
Maps each DBMS concurrency concept to concrete ChessDB workflows and SQLite mechanisms.

## a) ACID Properties ("Finish a Rated Game" Transaction)

When a rated game finishes, one transaction executes 5 writes:
1. `UPDATE games SET status='finished', result=?, termination=?, ended_at=datetime('now') WHERE id=?`
2. `UPDATE ratings SET rating=?, version=version+1 WHERE user_id=? AND category=?` (White)
3. `UPDATE ratings SET rating=?, version=version+1 WHERE user_id=? AND category=?` (Black)
4. `INSERT INTO rating_history ...` (White)
5. `INSERT INTO rating_history ...` (Black)

- **Atomicity**: Either all 5 statements commit together or none do (if step 3 fails, steps 1–2 roll back so ratings never drift from game results).
- **Consistency**: `CHECK` constraints (e.g., `status='finished' => result IS NOT NULL`) and foreign keys must hold before and after the transaction; any violation aborts and rolls back.
- **Isolation**: Concurrent readers (e.g., leaderboard queries) see either the pre-game ratings or both updated ratings—never a half-finished state where White's rating updated but Black's did not.
- **Durability**: Once committed, SQLite's Write-Ahead Log (`PRAGMA journal_mode=WAL`) flushes the commit record to disk so the finished game and ratings survive a process crash.

---

## b) Transaction Life Cycle

```mermaid
stateDiagram-v2
  [*] --> Active : BEGIN
  Active --> PartiallyCommitted : Final statement executed
  Active --> Failed : Constraint / runtime error
  PartiallyCommitted --> Committed : WAL flush / COMMIT succeeds
  PartiallyCommitted --> Failed : Disk / commit error
  Failed --> Aborted : ROLLBACK
  Committed --> Terminated
  Aborted --> Terminated
  Terminated --> [*]
```

---

## c) Serializability & Precedence Graphs

Consider two concurrent transactions $T_1$ (Game 10: Alice vs Bob) and $T_2$ (Game 11: Alice vs Bob) both reading and updating `(Alice, rapid)` ($R_A$) and `(Bob, rapid)` ($R_B$).

### Conflict-Serializable Schedule ($S_1$, equivalent to $T_1 \rightarrow T_2$)
| Step | $T_1$ | $T_2$ |
|---|---|---|
| 1 | `READ(R_A)` | |
| 2 | `WRITE(R_A)` | |
| 3 | `READ(R_B)` | |
| 4 | `WRITE(R_B)` | |
| 5 | | `READ(R_A)` |
| 6 | | `WRITE(R_A)` |
| 7 | | `READ(R_B)` |
| 8 | | `WRITE(R_B)` |

Conflicts: $T_1$ writes $R_A$ before $T_2$ reads/writes $R_A$ ($T_1 \to T_2$), and $T_1$ writes $R_B$ before $T_2$ reads/writes $R_B$ ($T_1 \to T_2$). No cycle -> **serializable**.

### Non-Conflict-Serializable Schedule ($S_2$)
| Step | $T_1$ | $T_2$ |
|---|---|---|
| 1 | `READ(R_A)` | |
| 2 | `WRITE(R_A)` | |
| 3 | | `READ(R_A)` |
| 4 | | `WRITE(R_A)` |
| 5 | | `READ(R_B)` |
| 6 | | `WRITE(R_B)` |
| 7 | `READ(R_B)` | |
| 8 | `WRITE(R_B)` | |

Conflicts: $T_1 \to T_2$ on $R_A$ (step 2 before 3), and $T_2 \to T_1$ on $R_B$ (step 6 before 7) -> **cycle** ($T_1 \leftrightarrow T_2$) -> **not conflict-serializable**.

```mermaid
flowchart LR
  subgraph S1["S1: Acyclic (Serializable)"]
    T1a["T1"] --> T2a["T2"]
  end
  subgraph S2["S2: Cyclic (Not Serializable)"]
    T1b["T1"] --> T2b["T2"]
    T2b --> T1b
  end
```

---

## d) Lock-Based Protocols & SQLite

- **Shared (`S`) vs. Exclusive (`X`) Locks**: Multiple readers may hold `S` locks concurrently; `X` locks are required for writes and exclude all other locks.
- **2PL (Two-Phase Locking)**: Growing phase (acquire locks, none released) followed by shrinking phase (release locks, none acquired) — guarantees conflict serializability.
- **Strict 2PL**: Holds all `X` locks until `COMMIT`/`ABORT` to prevent cascading aborts.
- **How SQLite Does It**: SQLite uses **database-level locking** with `WAL` mode (concurrent readers + single writer). Using `BEGIN IMMEDIATE` acquires the write lock up front; if another writer holds it, SQLite returns `SQLITE_BUSY`, which our app handles with bounded retry/backoff.

---

## e) Timestamp-Based Protocol

Each transaction $T_i$ gets a unique timestamp $TS(T_i)$. Every data item $Q$ tracks `W-TS(Q)` and `R-TS(Q)`:
- **Read rule**: If $TS(T_i) < W\text{-}TS(Q)$, abort $T_i$; else allow read and set $R\text{-}TS(Q) = \max(R\text{-}TS(Q), TS(T_i))$.
- **Write rule**: If $TS(T_i) < R\text{-}TS(Q)$ or $TS(T_i) < W\text{-}TS(Q)$, abort $T_i$; else write and set $W\text{-}TS(Q) = TS(T_i)$.
- **Thomas Write Rule**: If $TS(T_i) < W\text{-}TS(Q)$ (and $TS(T_i) \ge R\text{-}TS(Q)$), the obsolete write is simply ignored instead of aborting $T_i$.

| Step | Action | Rule / Outcome |
|---|---|---|
| 1 | $T_1$ ($TS=10$) reads $R_A$ | Allowed; $R\text{-}TS(R_A)=10$ |
| 2 | $T_2$ ($TS=20$) writes $R_A$ | $20 \ge R\text{-}TS(10)$ & $W\text{-}TS(0)$ -> Allowed; $W\text{-}TS(R_A)=20$ |
| 3 | $T_3$ ($TS=15$) writes $R_A$ | $15 \ge R\text{-}TS(10)$ but $15 < W\text{-}TS(20)$ -> **Ignored** by Thomas Write Rule (or aborted under strict TS) |

---

## f) Validation-Based (Optimistic) Concurrency Control

Three phases: **Read** (read data + `version`), **Validation** (verify no concurrent write modified the row), **Write** (apply changes).
- **Our Implementation**: `ratings` and `games` include a `version` column:
  ```sql
  UPDATE ratings
  SET rating = ?, version = version + 1, updated_at = datetime('now')
  WHERE user_id = ? AND category = ? AND version = ?;
  ```
  If `changes === 0`, another transaction committed first; our service rolls back and retries with the fresh `rating` and `version`.

---

## g) Deadlock Handling & Prevention

- **Wait-For Graph**: If $T_1$ holds `X(Alice)` and waits for `X(Bob)`, while $T_2$ holds `X(Bob)` and waits for `X(Alice)`, a cycle $T_1 \to T_2 \to T_1$ forms.
- **Detection vs. Prevention**: Detection periodically checks the wait-for graph for cycles and aborts a victim; prevention orders lock requests or uses timestamps so cycles cannot form.

| Scheme | Rule when $T_i$ requests lock held by $T_j$ | Behavior |
|---|---|---|
| **Wait-Die** (non-preemptive) | If $TS(T_i) < TS(T_j)$ (older waits), $T_i$ waits; else $T_i$ dies (aborts) | Older transactions wait; younger restart |
| **Wound-Wait** (preemptive) | If $TS(T_i) < TS(T_j)$ (older wounds), $T_j$ is aborted; else $T_i$ waits | Older transactions preempt; fewer restarts |

- **How We Avoid Deadlocks in Code**: Whenever a transaction updates two players' ratings, it **always acquires/updates them in ascending `user_id` order** (`MIN(white_id, black_id)` then `MAX(white_id, black_id)`), eliminating circular wait.
