import bcrypt from 'bcryptjs';
import { Chess } from 'chess.js';
import { env } from '../../config/env.js';
import { validatePuzzleData } from '../../utils/puzzleValidation.js';

function createRng(seed = 20261219) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playRandomGame(rng, maxPlies = 80) {
  const chess = new Chess();
  const moves = [];
  let termination = null;
  let result = null;

  for (let ply = 1; ply <= maxPlies; ply++) {
    if (chess.isGameOver()) break;
    // Allow occasional early resignation after 16 plies
    if (ply > 16 && rng() < 0.04) {
      const loserIsWhite = chess.turn() === 'w';
      result = loserIsWhite ? '0-1' : '1-0';
      termination = 'resignation';
      break;
    }
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) break;
    const pick = legal[Math.floor(rng() * legal.length)];
    const moved = chess.move(pick);
    moves.push({
      ply,
      san: moved.san,
      uci: `${moved.from}${moved.to}${moved.promotion || ''}`,
      fen_after: chess.fen(),
      time_spent_ms: Math.floor(800 + rng() * 6500),
    });
  }

  if (!result) {
    if (chess.isCheckmate()) {
      result = chess.turn() === 'w' ? '0-1' : '1-0';
      termination = 'checkmate';
    } else if (chess.isStalemate()) {
      result = '1/2-1/2';
      termination = 'stalemate';
    } else if (chess.isInsufficientMaterial()) {
      result = '1/2-1/2';
      termination = 'insufficient_material';
    } else if (chess.isThreefoldRepetition()) {
      result = '1/2-1/2';
      termination = 'threefold_repetition';
    } else if (chess.isDraw()) {
      result = '1/2-1/2';
      termination = 'fifty_move';
    } else {
      // Max plies reached -> simulated draw agreement or resignation
      if (rng() < 0.5) {
        result = '1/2-1/2';
        termination = 'draw_agreement';
      } else {
        result = rng() < 0.5 ? '1-0' : '0-1';
        termination = 'resignation';
      }
    }
  }

  return {
    initial_fen: new Chess().fen(),
    current_fen: chess.fen(),
    pgn: chess.pgn(),
    moves,
    result,
    termination,
  };
}

function validatePuzzle(fen, movesUci) {
  try {
    const chess = new Chess(fen);
    const tokens = movesUci.trim().split(/\s+/);
    if (tokens.length < 2) return false;
    for (const uci of tokens) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      const move = chess.move({ from, to, promotion });
      if (!move) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function seedDev(db) {
  if (env.NODE_ENV === 'production') {
    console.error('Refusing to run seed_dev in production.');
    process.exit(1);
  }

  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (existingUsers > 0) {
    console.log('Dev seed already present; skipping.');
    return;
  }

  const rng = createRng(20261219);
  const passwordHash = bcrypt.hashSync('Password123!', env.BCRYPT_ROUNDS);

  const usersSpec = [
    { username: 'admin', email: 'admin@chessdb.local', display: 'Site Admin', role: 'admin', title: null, country: 'US', streak: 14 },
    { username: 'mod', email: 'mod@chessdb.local', display: 'FairPlay Mod', role: 'moderator', title: null, country: 'GB', streak: 9 },
    { username: 'nm_player', email: 'nm@chessdb.local', display: 'NM Victor', role: 'user', title: 'NM', country: 'CA', streak: 21 },
    { username: 'alice', email: 'alice@chessdb.local', display: 'Alice', role: 'user', title: null, country: 'US', streak: 5 },
    { username: 'bob', email: 'bob@chessdb.local', display: 'Bob', role: 'user', title: null, country: 'IN', streak: 3 },
    { username: 'carol', email: 'carol@chessdb.local', display: 'Carol', role: 'user', title: null, country: 'DE', streak: 8 },
    { username: 'dave', email: 'dave@chessdb.local', display: 'Dave', role: 'user', title: null, country: 'FR', streak: 1 },
    { username: 'eve', email: 'eve@chessdb.local', display: 'Eve', role: 'user', title: null, country: 'BR', streak: 12 },
    { username: 'frank', email: 'frank@chessdb.local', display: 'Frank', role: 'user', title: null, country: 'IN', streak: 0 },
    { username: 'grace', email: 'grace@chessdb.local', display: 'Grace', role: 'user', title: null, country: 'JP', streak: 4 },
    { username: 'heidi', email: 'heidi@chessdb.local', display: 'Heidi', role: 'user', title: null, country: 'NO', streak: 2 },
    { username: 'ivan', email: 'ivan@chessdb.local', display: 'Ivan', role: 'user', title: null, country: 'PL', streak: 6 },
  ];

  const tx = db.transaction(() => {
    const insertUser = db.prepare(`
      INSERT INTO users (username, email, password_hash, display_name, country_code, title, role, streak_days, last_online_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    const insertStaff = db.prepare(`
      INSERT INTO staff_profiles (user_id, permissions) VALUES (?, ?)
    `);

    const userIds = [];
    const userByName = {};
    for (const u of usersSpec) {
      const res = insertUser.run(u.username, u.email, passwordHash, u.display, u.country, u.title, u.role, u.streak);
      const id = Number(res.lastInsertRowid);
      userIds.push(id);
      userByName[u.username] = id;
      if (u.role === 'admin') {
        insertStaff.run(id, 'all');
      } else if (u.role === 'moderator') {
        insertStaff.run(id, 'review_reports,mute_users');
      }
    }

    const timeControls = db.prepare('SELECT id, time_class, base_seconds FROM time_controls ORDER BY id').all();
    const bots = db.prepare('SELECT id FROM bots ORDER BY id').all();

    const insertGameActive = db.prepare(`
      INSERT INTO games (white_user_id, black_user_id, bot_id, time_control_id, is_rated, status, initial_fen, current_fen, white_time_ms, black_time_ms, started_at)
      VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, datetime('now', ?))
    `);
    const insertMove = db.prepare(`
      INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const finishGame = db.prepare(`
      UPDATE games
      SET status = 'finished', result = ?, termination = ?, current_fen = ?, pgn = ?, white_time_ms = ?, black_time_ms = ?, ended_at = datetime('now', ?)
      WHERE id = ?
    `);
    const getRating = db.prepare(`SELECT rating FROM ratings WHERE user_id = ? AND category = ?`);
    const updateRating = db.prepare(`
      UPDATE ratings SET rating = ?, version = version + 1, updated_at = datetime('now')
      WHERE user_id = ? AND category = ?
    `);
    const insertRatingHist = db.prepare(`
      INSERT INTO rating_history (user_id, category, rating_before, rating_after, game_id)
      VALUES (?, ?, ?, ?, ?)
    `);

    const winners = new Set();

    // 40 finished human games
    for (let i = 0; i < 40; i++) {
      const wIdx = Math.floor(rng() * userIds.length);
      let bIdx = Math.floor(rng() * userIds.length);
      if (bIdx === wIdx) bIdx = (wIdx + 1) % userIds.length;
      const whiteId = userIds[wIdx];
      const blackId = userIds[bIdx];
      const tc = timeControls[i % timeControls.length];
      const sim = playRandomGame(rng, 80);
      const baseMs = tc.base_seconds * 1000;
      const offsetMinutes = `-${(40 - i) * 15} minutes`;
      const endOffset = `-${(40 - i) * 15 - 5} minutes`;

      const gRes = insertGameActive.run(
        whiteId,
        blackId,
        null,
        tc.id,
        1,
        sim.initial_fen,
        sim.initial_fen,
        baseMs,
        baseMs,
        offsetMinutes
      );
      const gameId = Number(gRes.lastInsertRowid);

      let wSpent = 0;
      let bSpent = 0;
      for (const m of sim.moves) {
        insertMove.run(gameId, m.ply, m.san, m.uci, m.fen_after, m.time_spent_ms);
        if (m.ply % 2 === 1) wSpent += m.time_spent_ms;
        else bSpent += m.time_spent_ms;
      }

      finishGame.run(
        sim.result,
        sim.termination,
        sim.current_fen,
        sim.pgn,
        Math.max(1000, baseMs - wSpent),
        Math.max(1000, baseMs - bSpent),
        endOffset,
        gameId
      );

      // Elo K=32
      const rW = getRating.get(whiteId, tc.time_class).rating;
      const rB = getRating.get(blackId, tc.time_class).rating;
      const expW = 1 / (1 + Math.pow(10, (rB - rW) / 400));
      const scoreW = sim.result === '1-0' ? 1 : sim.result === '0-1' ? 0 : 0.5;
      const newW = Math.round(rW + 32 * (scoreW - expW));
      const newB = Math.round(rB + 32 * (1 - scoreW - (1 - expW)));

      updateRating.run(newW, whiteId, tc.time_class);
      updateRating.run(newB, blackId, tc.time_class);
      insertRatingHist.run(whiteId, tc.time_class, rW, newW, gameId);
      insertRatingHist.run(blackId, tc.time_class, rB, newB, gameId);

      if (sim.result === '1-0') winners.add(whiteId);
      else if (sim.result === '0-1') winners.add(blackId);
    }

    // 5 finished bot games
    for (let i = 0; i < 5; i++) {
      const userId = userIds[(i + 3) % userIds.length];
      const botId = bots[i % bots.length].id;
      const tc = timeControls[5]; // 10 min rapid
      const userIsWhite = i % 2 === 0;
      const sim = playRandomGame(rng, 50);
      const baseMs = tc.base_seconds * 1000;

      const gRes = insertGameActive.run(
        userIsWhite ? userId : null,
        userIsWhite ? null : userId,
        botId,
        tc.id,
        0,
        sim.initial_fen,
        sim.initial_fen,
        baseMs,
        baseMs,
        '-10 minutes'
      );
      const gameId = Number(gRes.lastInsertRowid);
      for (const m of sim.moves) {
        insertMove.run(gameId, m.ply, m.san, m.uci, m.fen_after, m.time_spent_ms);
      }
      finishGame.run(
        sim.result,
        sim.termination,
        sim.current_fen,
        sim.pgn,
        baseMs - 5000,
        baseMs - 5000,
        '-5 minutes',
        gameId
      );
    }

    // 3 clubs with members + posts
    const clubsSpec = [
      { slug: 'tactics-central', name: 'Tactics Central', desc: 'Daily tactics and calculation drills.', country: 'US', owner: userByName.alice },
      { slug: 'endgame-lab', name: 'Endgame Lab', desc: 'Rook and pawn endgames study group.', country: 'DE', owner: userByName.nm_player },
      { slug: 'blitz-arena', name: 'Blitz Arena', desc: 'Fast 3+2 and 5+0 community matches.', country: 'IN', owner: userByName.bob },
    ];
    const insertClub = db.prepare(`INSERT INTO clubs (slug, name, description, country_code, owner_id) VALUES (?, ?, ?, ?, ?)`);
    const insertClubMember = db.prepare(`INSERT OR IGNORE INTO club_members (club_id, user_id, role) VALUES (?, ?, ?)`);
    const insertClubPost = db.prepare(`INSERT INTO club_posts (club_id, author_id, body) VALUES (?, ?, ?)`);

    for (let cIdx = 0; cIdx < clubsSpec.length; cIdx++) {
      const c = clubsSpec[cIdx];
      const cRes = insertClub.run(c.slug, c.name, c.desc, c.country, c.owner);
      const clubId = Number(cRes.lastInsertRowid);
      for (let m = 0; m < 4; m++) {
        const memberId = userIds[(cIdx * 3 + m) % userIds.length];
        insertClubMember.run(clubId, memberId, m === 0 ? 'admin' : 'member');
      }
      insertClubPost.run(clubId, c.owner, `Welcome to ${c.name}!`);
    }

    // 15 friendships
    const insertFriend = db.prepare(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, ?)`);
    let fCount = 0;
    for (let a = 0; a < userIds.length && fCount < 15; a++) {
      for (let b = a + 1; b < userIds.length && fCount < 15; b++) {
        const status = fCount < 11 ? 'accepted' : 'pending';
        insertFriend.run(userIds[a], userIds[b], status);
        fCount++;
      }
    }

    // 10+ validated puzzles with themes (Lichess format: 1st move = opponent setup)
    const candidatePuzzles = [
      { id: 'pz001', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 b - - 0 1', moves_uci: 'g8h8 e1e8', rating: 900, rd: 75, pop: 95, nb: 1200, daily: '2026-12-19', themes: ['backRankMate', 'mateIn1'] },
      { id: 'pz002', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', moves_uci: 'f6h5 c4f7 e8e7 d2d3', rating: 1100, rd: 80, pop: 90, nb: 980, daily: null, themes: ['opening', 'fork'] },
      { id: 'pz003', fen: '4r1k1/5ppp/8/8/8/8/P4PPP/1Q4K1 w - - 0 1', moves_uci: 'b1b2 e8e1', rating: 850, rd: 70, pop: 88, nb: 1500, daily: null, themes: ['backRankMate', 'mateIn1'] },
      { id: 'pz004', fen: 'r2q1rk1/ppp2ppp/2n1bn2/3pp3/4P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1', moves_uci: 'e4d5 e6d5', rating: 1250, rd: 85, pop: 80, nb: 640, daily: null, themes: ['middlegame', 'capture'] },
      { id: 'pz005', fen: '6k1/5p1p/6p1/8/8/3Q4/5PPP/6K1 b - - 0 1', moves_uci: 'g8g7 d3d4', rating: 1050, rd: 90, pop: 82, nb: 510, daily: null, themes: ['endgame', 'check'] },
      { id: 'pz006', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 4', moves_uci: 'f6g4 c4f7 e8f7 f3g5', rating: 1400, rd: 75, pop: 91, nb: 840, daily: null, themes: ['fork', 'sacrifice'] },
      { id: 'pz007', fen: '3r2k1/5ppp/8/8/8/8/5PPP/2R3K1 b - - 0 1', moves_uci: 'd8c8 c1c8', rating: 800, rd: 65, pop: 94, nb: 2100, daily: null, themes: ['backRankMate', 'mateIn1'] },
      { id: 'pz008', fen: '5rk1/5ppp/8/8/8/8/4QPPP/6K1 b - - 0 1', moves_uci: 'f8e8 e2e8', rating: 950, rd: 70, pop: 89, nb: 1100, daily: null, themes: ['backRankMate', 'mateIn1'] },
      { id: 'pz009', fen: '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', moves_uci: 'e8d8 e2d2', rating: 1000, rd: 80, pop: 84, nb: 420, daily: null, themes: ['endgame', 'skewer'] },
      { id: 'pz010', fen: '3r1rk1/5ppp/8/8/8/8/4QPPP/4R1K1 b - - 0 1', moves_uci: 'd8d2 e2e8 f8e8 e1e8', rating: 1350, rd: 75, pop: 93, nb: 900, daily: null, themes: ['backRankMate', 'mateIn2', 'sacrifice'] },
      { id: 'pz011', fen: '5rk1/5ppp/8/8/8/2Q5/5PPP/4R1K1 b - - 0 1', moves_uci: 'f8a8 c3c8 a8c8 e1e8', rating: 1450, rd: 75, pop: 92, nb: 750, daily: null, themes: ['backRankMate', 'mateIn2', 'sacrifice'] },
    ];

    const insertPuzzle = db.prepare(`
      INSERT INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTheme = db.prepare(`INSERT OR IGNORE INTO themes (name) VALUES (?)`);
    const selectTheme = db.prepare(`SELECT id FROM themes WHERE name = ?`);
    const insertPuzzleTheme = db.prepare(`INSERT OR IGNORE INTO puzzle_themes (puzzle_id, theme_id) VALUES (?, ?)`);

    let validPuzzles = 0;
    for (const p of candidatePuzzles) {
      const check = validatePuzzleData({ fen: p.fen, moves_uci: p.moves_uci, themes: p.themes });
      if (!check.valid) continue;
      insertPuzzle.run(p.id, p.fen, p.moves_uci, p.rating, p.rd, p.pop, p.nb, p.daily);
      for (const tName of p.themes) {
        insertTheme.run(tName);
        const { id: themeId } = selectTheme.get(tName);
        insertPuzzleTheme.run(p.id, themeId);
      }
      validPuzzles++;
    }
    if (validPuzzles < 10) {
      throw new Error(`Expected at least 10 valid puzzles, got ${validPuzzles}`);
    }

    // User awards
    const awardRows = db.prepare('SELECT id, code FROM awards').all();
    const awardByCode = Object.fromEntries(awardRows.map((a) => [a.code, a.id]));
    const insertUserAward = db.prepare(`INSERT OR IGNORE INTO user_awards (user_id, award_id) VALUES (?, ?)`);

    for (const wId of winners) {
      insertUserAward.run(wId, awardByCode.first_win);
    }
    for (const c of clubsSpec) {
      insertUserAward.run(c.owner, awardByCode.club_founder);
    }
    insertUserAward.run(userByName.nm_player, awardByCode.streak_7);
  });

  tx();
}
