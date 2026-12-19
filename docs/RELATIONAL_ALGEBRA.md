Purpose: Demonstrates 14 Relational Algebra queries (fundamental and extended) and 2 Tuple Relational Calculus queries against ChessDB.
Every SQL block is executable against the seeded SQLite database and verified via `npm run docs:check-ra`.

## Procedural vs. Declarative Note
- **Relational Algebra (RA)** is **procedural**: it specifies *how* to compute a result as a sequence of operations (select, project, join, aggregate).
- **Tuple Relational Calculus (TRC)** is **declarative**: it specifies *what* tuples belong in the result using a predicate `{ t | P(t) }` without prescribing an execution order.

---

## 14 Relational Algebra Queries

### Q1. Selection ($\sigma$) — Rapid Time Controls
**RA**: $\sigma_{\text{time\_class} = \text{'rapid'}}(\text{time\_controls})$
```sql
SELECT id, label, base_seconds, increment_seconds
FROM time_controls
WHERE time_class = 'rapid';
```
Sample output: `(6, '10 min', 600, 0)`, `(7, '15 | 10', 900, 10)`, `(8, '30 min', 1800, 0)`.

### Q2. Projection ($\pi$) — Distinct User Roles
**RA**: $\pi_{\text{role}}(\text{users})$
```sql
SELECT DISTINCT role
FROM users
ORDER BY role;
```
Sample output: `'admin'`, `'moderator'`, `'user'`.

### Q3. Rename ($\rho$) — Rename User Columns
**RA**: $\rho_{U(\text{uid}, \text{handle}, \text{country})}(\pi_{\text{id}, \text{username}, \text{country\_code}}(\text{users}))$
```sql
SELECT id AS uid, username AS handle, country_code AS country
FROM users
ORDER BY id
LIMIT 3;
```
Sample output: `(1, 'admin', 'US')`, `(2, 'mod', 'GB')`, `(3, 'nm_player', 'CA')`.

### Q4. Union ($\cup$) — All Users Who Played White or Black
**RA**: $\pi_{\text{white\_user\_id}}(\sigma_{\text{white\_user\_id} \neq \text{NULL}}(\text{games})) \cup \pi_{\text{black\_user\_id}}(\sigma_{\text{black\_user\_id} \neq \text{NULL}}(\text{games}))$
```sql
SELECT white_user_id AS user_id FROM games WHERE white_user_id IS NOT NULL
UNION
SELECT black_user_id AS user_id FROM games WHERE black_user_id IS NOT NULL
ORDER BY user_id;
```
Sample output: `1, 2, 3, ...` (all active player IDs).

### Q5. Set Difference ($-$) — Users Who Have Never Joined Any Club
**RA**: $\pi_{\text{id}}(\text{users}) - \pi_{\text{user\_id}}(\text{club\_members})$
```sql
SELECT id AS user_id FROM users
EXCEPT
SELECT user_id FROM club_members
ORDER BY user_id;
```
Sample output: user IDs not present in `club_members`.

### Q6. Set Intersection ($\cap$) — Users Who Both Own a Club and Earned an Award
**RA**: $\pi_{\text{owner\_id}}(\text{clubs}) \cap \pi_{\text{user\_id}}(\text{user\_awards})$
```sql
SELECT owner_id AS user_id FROM clubs
INTERSECT
SELECT user_id FROM user_awards
ORDER BY user_id;
```
Sample output: `3, 4, 5` (`nm_player`, `alice`, `bob`).

### Q7. Cartesian Product ($\times$) — User-Award Possible Combinations (Sampled)
**RA**: $\pi_{\text{username}}(\sigma_{\text{id} \le 2}(\text{users})) \times \pi_{\text{code}}(\sigma_{\text{id} \le 2}(\text{awards}))$
```sql
SELECT u.username, a.code
FROM (SELECT username FROM users WHERE id <= 2) u
CROSS JOIN (SELECT code FROM awards WHERE id <= 2) a
ORDER BY u.username, a.code;
```
Sample output: `('admin', 'first_win')`, `('admin', 'ten_games')`, `('mod', 'first_win')`, `('mod', 'ten_games')`.

### Q8. Natural / Equi-Join ($\bowtie$) — Bots with Their Category Name
**RA**: $\pi_{\text{bots.name}, \text{elo}, \text{bot\_categories.name}}(\text{bots} \bowtie_{\text{bots.category\_id} = \text{bot\_categories.id}} \text{bot\_categories})$
```sql
SELECT b.name AS bot_name, b.elo, bc.name AS category
FROM bots b
JOIN bot_categories bc ON b.category_id = bc.id
ORDER BY b.elo;
```
Sample output: `('PawnBot', 400, 'Beginner')`, `('KnightBot', 700, 'Beginner')`, `('BishopBot', 1100, 'Intermediate')`.

### Q9. Theta-Join ($\bowtie_\theta$) — Users Paired with Puzzles Above Their Puzzle Rating
**RA**: $\pi_{\text{username}, \text{r.rating}, \text{p.id}, \text{p.rating}}(\sigma_{\text{r.category} = \text{'puzzle'}}(\text{users} \bowtie \text{ratings}) \bowtie_{\text{p.rating} > \text{r.rating}} \text{puzzles})$
```sql
SELECT u.username, r.rating AS user_puzzle_rating, p.id AS puzzle_id, p.rating AS puzzle_rating
FROM users u
JOIN ratings r ON r.user_id = u.id AND r.category = 'puzzle'
JOIN puzzles p ON p.rating > r.rating
ORDER BY u.username, p.rating
LIMIT 5;
```
Sample output: `('admin', 1200, 'pz004', 1250)`, `('admin', 1200, 'pz006', 1400)`, ...

### Q10. Left Outer Join ($\mathbin{\text{⟕}}$) — All Users and Their Staff Permissions (if Any)
**RA**: $\pi_{\text{username}, \text{role}, \text{permissions}}(\text{users} \mathbin{\text{⟕}}_{\text{users.id} = \text{staff\_profiles.user\_id}} \text{staff\_profiles})$
```sql
SELECT u.username, u.role, sp.permissions
FROM users u
LEFT OUTER JOIN staff_profiles sp ON sp.user_id = u.id
ORDER BY u.id
LIMIT 5;
```
Sample output: `('admin', 'admin', 'all')`, `('mod', 'moderator', 'review_reports,mute_users')`, `('nm_player', 'user', NULL)`.

### Q11. Generalized Projection — Effective Total Clock Seconds for a 40-Move Game
**RA**: $\pi_{\text{label}, \text{base\_seconds} + 40 \times \text{increment\_seconds} \rightarrow \text{est\_total\_sec}}(\text{time\_controls})$
```sql
SELECT label, base_seconds + 40 * increment_seconds AS est_total_sec
FROM time_controls
ORDER BY est_total_sec;
```
Sample output: `('1 min', 60)`, `('2 | 1', 160)`, `('3 min', 180)`.

### Q12. Aggregation ($\gamma$) — Games Played & Average Moves per Time Class
**RA**: $_{\text{time\_class}}\gamma_{\text{COUNT(g.id)} \rightarrow \text{games\_cnt}, \text{AVG(m\_cnt)} \rightarrow \text{avg\_plies}}(\text{games} \bowtie \text{time\_controls})$
```sql
SELECT tc.time_class, COUNT(DISTINCT g.id) AS games_cnt, ROUND(AVG(mc.ply_cnt), 1) AS avg_plies
FROM games g
JOIN time_controls tc ON tc.id = g.time_control_id
JOIN (SELECT game_id, COUNT(*) AS ply_cnt FROM moves GROUP BY game_id) mc ON mc.game_id = g.id
GROUP BY tc.time_class
ORDER BY tc.time_class;
```
Sample output: `blitz`, `bullet`, `rapid` with game counts and average plies.

### Q13. Assignment ($\leftarrow$) — Top Rapid Players Above 1200
**RA**:
$\text{RapidRatings} \leftarrow \sigma_{\text{category} = \text{'rapid'} \land \text{rating} > 1200}(\text{ratings})$
$\pi_{\text{username}, \text{rating}}(\text{users} \bowtie_{\text{users.id} = \text{RapidRatings.user\_id}} \text{RapidRatings})$
```sql
WITH RapidRatings AS (
  SELECT user_id, rating
  FROM ratings
  WHERE category = 'rapid' AND rating > 1200
)
SELECT u.username, rr.rating
FROM users u
JOIN RapidRatings rr ON rr.user_id = u.id
ORDER BY rr.rating DESC;
```
Sample output: users with rapid rating > 1200 sorted descending.

### Q14. Division ($\div$) — Users Who Have Played in Every Time Class (`bullet`, `blitz`, `rapid`)
**RA**: $\pi_{\text{user\_id}, \text{time\_class}}(\text{v\_user\_game\_stats}) \div \pi_{\text{time\_class}}(\text{time\_controls})$
```sql
SELECT u.id, u.username
FROM users u
WHERE NOT EXISTS (
  SELECT DISTINCT tc.time_class
  FROM time_controls tc
  WHERE NOT EXISTS (
    SELECT 1
    FROM v_user_game_stats s
    WHERE s.user_id = u.id AND s.time_class = tc.time_class
  )
)
ORDER BY u.id;
```
Sample output: users who completed at least one `bullet`, `blitz`, and `rapid` game.

---

## 2 Tuple Relational Calculus (TRC) Queries

### TRC-1: All Bot Names with Elo $\ge 1400$
$$\{ t \mid \exists b \in \text{bots}\ (b.\text{elo} \ge 1400 \land t.\text{name} = b.\text{name} \land t.\text{elo} = b.\text{elo}) \}$$
```sql
SELECT b.name, b.elo
FROM bots b
WHERE b.elo >= 1400
ORDER BY b.elo;
```

### TRC-2: All Users Who Have at Least One Accepted Friendship
$$\{ t \mid \exists u \in \text{users}\ \exists f \in \text{friendships}\ (f.\text{status} = \text{'accepted'} \land (f.\text{requester\_id} = u.\text{id} \lor f.\text{addressee\_id} = u.\text{id}) \land t.\text{username} = u.\text{username}) \}$$
```sql
SELECT DISTINCT u.username
FROM users u
WHERE EXISTS (
  SELECT 1
  FROM friendships f
  WHERE f.status = 'accepted'
    AND (f.requester_id = u.id OR f.addressee_id = u.id)
)
ORDER BY u.username;
```
