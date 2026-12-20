export function createModerationRepository(db) {
  return {
    userByName: name => db.prepare('SELECT id, username, role FROM users WHERE username = ?').get(name),
    userById: id => db.prepare('SELECT id, username, role, account_status FROM users WHERE id = ?').get(id),
    gameById: id => db.prepare('SELECT id, status, white_user_id, black_user_id FROM games WHERE id = ?').get(id),
    createReport(reporter, target, reason, details, gameId) {
      return db.transaction(() => {
        const count = db.prepare("SELECT COUNT(*) n FROM reports WHERE reporter_id = ? AND created_at >= date('now')").get(reporter).n;
        if (count >= 5) return null;
        return Number(db.prepare('INSERT INTO reports(reporter_id, reported_id, reason, details, game_id) VALUES (?,?,?,?,?)')
          .run(reporter, target, reason, details, gameId ?? null).lastInsertRowid);
      }).immediate();
    },
    reports(status) {
      return db.prepare(`SELECT r.*, a.username reporter_username, b.username reported_username
        FROM reports r JOIN users a ON a.id=r.reporter_id JOIN users b ON b.id=r.reported_id
        WHERE (? IS NULL OR r.status=?) ORDER BY r.id DESC LIMIT 200`).all(status, status);
    },
    resolve(id, reviewer, action, reviewerRole) {
      return db.transaction(() => {
        const report = db.prepare('SELECT * FROM reports WHERE id=?').get(id);
        if (!report) return { error: 'missing' };
        if (report.status !== 'queued') return { error: 'resolved' };
        const target = this.userById(report.reported_id);
        if (action === 'ban' && (target.id === reviewer || (reviewerRole !== 'admin' && target.role !== 'user') || target.role === 'admin')) return { error: 'forbidden' };
        let games = [];
        if (action === 'warn') {
          db.prepare('INSERT INTO notifications(user_id,type,payload) VALUES (?,?,?)')
            .run(target.id, 'moderation:warning', JSON.stringify({ reportId: Number(id), reason: report.reason }));
        }
        if (action === 'ban') {
          games = db.prepare("SELECT id FROM games WHERE status='active' AND (white_user_id=? OR black_user_id=?)").all(target.id, target.id).map(g => g.id);
          db.prepare("UPDATE users SET account_status='banned' WHERE id=?").run(target.id);
          db.prepare("UPDATE sessions SET revoked_at=datetime('now') WHERE user_id=? AND revoked_at IS NULL").run(target.id);
          db.prepare(`UPDATE games SET status='aborted', result=NULL, termination='aborted',
            ended_at=datetime('now'), version=version+1 WHERE status='active' AND (white_user_id=? OR black_user_id=?)`).run(target.id, target.id);
        }
        db.prepare("UPDATE reports SET status=?, reviewed_by=?, reviewed_at=datetime('now') WHERE id=?")
          .run(action === 'dismiss' ? 'dismissed' : 'actioned', reviewer, id);
        return { games, userId: target.id, status: action === 'dismiss' ? 'dismissed' : 'actioned' };
      }).immediate();
    },
    searchUsers(q) {
      return db.prepare(`SELECT id, username, display_name, role, account_status FROM users
        WHERE instr(lower(username), lower(?)) > 0 ORDER BY username LIMIT 100`).all(q);
    },
    setRole(id, role) {
      return db.transaction(() => {
        if (!this.userById(id)) return false;
        db.prepare('UPDATE users SET role=? WHERE id=?').run(role, id);
        if (role === 'user') db.prepare('DELETE FROM staff_profiles WHERE user_id=?').run(id);
        else db.prepare(`INSERT INTO staff_profiles(user_id, permissions) VALUES (?,?)
          ON CONFLICT(user_id) DO UPDATE SET permissions=excluded.permissions`)
          .run(id, role === 'admin' ? 'all' : 'review_reports,mute_users');
        return true;
      }).immediate();
    },
    stats() {
      return db.transaction(() => {
        const all = sql => db.prepare(sql).all();
        const one = sql => db.prepare(sql).get();
        return {
          registrations: all("SELECT date(created_at) day, COUNT(*) count FROM users WHERE created_at >= date('now','-29 days') GROUP BY day ORDER BY day"),
          gamesPerDay: all(`SELECT date(g.started_at) day, t.time_class, COUNT(*) count FROM games g
            JOIN time_controls t ON t.id=g.time_control_id WHERE g.started_at >= date('now','-29 days')
            GROUP BY day,t.time_class ORDER BY day,t.time_class`),
          activeUsers: one("SELECT COUNT(*) count FROM users WHERE last_online_at >= datetime('now','-24 hours')").count,
          averageLength: all(`SELECT t.time_class, AVG((SELECT COUNT(*) FROM moves m WHERE m.game_id=g.id))/2.0 average_moves
            FROM games g JOIN time_controls t ON t.id=g.time_control_id WHERE g.status='finished' GROUP BY t.time_class`),
          outcomes: one(`SELECT COUNT(*) total, COALESCE(SUM(result='1-0'),0) white_wins,
            COALESCE(SUM(result='0-1'),0) black_wins, COALESCE(SUM(result='1/2-1/2'),0) draws
            FROM games WHERE status='finished'`),
          topPlayers: all(`SELECT u.username, COUNT(*) games FROM (
            SELECT white_user_id id FROM games WHERE status='finished' AND white_user_id IS NOT NULL
            UNION ALL SELECT black_user_id FROM games WHERE status='finished' AND black_user_id IS NOT NULL
            ) p JOIN users u ON u.id=p.id GROUP BY u.id ORDER BY games DESC,u.username LIMIT 10`),
          terminations: all("SELECT termination, COUNT(*) count FROM games WHERE status='finished' GROUP BY termination ORDER BY count DESC"),
          ratings: all(`SELECT CAST(floor(rating / 100.0)*100 AS INTEGER) bucket, category, COUNT(*) count
            FROM ratings WHERE category <> 'puzzle' GROUP BY bucket,category ORDER BY bucket,category`),
          puzzlesByTheme: all(`SELECT t.name, COUNT(*) attempts, SUM(a.solved) solved,
            100.0*SUM(a.solved)/COUNT(*) success_percent FROM puzzle_attempts a
            JOIN puzzle_themes pt ON pt.puzzle_id=a.puzzle_id JOIN themes t ON t.id=pt.theme_id
            GROUP BY t.id ORDER BY t.name`),
          gameTypes: all(`SELECT CASE WHEN bot_id IS NULL THEN 'human' ELSE 'bot' END type, COUNT(*) count
            FROM games WHERE status='finished' GROUP BY type`),
        };
      })();
    },
  };
}
