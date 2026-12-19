export function seedReference(db) {
  const timeControls = [
    { label: '1 min', time_class: 'bullet', base_seconds: 60, increment_seconds: 0 },
    { label: '2 | 1', time_class: 'bullet', base_seconds: 120, increment_seconds: 1 },
    { label: '3 min', time_class: 'blitz', base_seconds: 180, increment_seconds: 0 },
    { label: '3 | 2', time_class: 'blitz', base_seconds: 180, increment_seconds: 2 },
    { label: '5 min', time_class: 'blitz', base_seconds: 300, increment_seconds: 0 },
    { label: '10 min', time_class: 'rapid', base_seconds: 600, increment_seconds: 0 },
    { label: '15 | 10', time_class: 'rapid', base_seconds: 900, increment_seconds: 10 },
    { label: '30 min', time_class: 'rapid', base_seconds: 1800, increment_seconds: 0 },
  ];

  const insertTc = db.prepare(`
    INSERT OR IGNORE INTO time_controls (label, time_class, base_seconds, increment_seconds)
    VALUES (?, ?, ?, ?)
  `);

  const botCategories = [
    {
      name: 'Beginner',
      bots: [
        { name: 'PawnBot', elo: 400, quote: 'Every pawn has a dream!' },
        { name: 'KnightBot', elo: 700, quote: 'Watch out for the fork.' },
      ],
    },
    {
      name: 'Intermediate',
      bots: [
        { name: 'BishopBot', elo: 1100, quote: 'Control the long diagonals.' },
        { name: 'RookBot', elo: 1450, quote: 'Open files win endgames.' },
      ],
    },
    {
      name: 'Advanced',
      bots: [
        { name: 'QueenBot', elo: 1850, quote: 'Precision in every tactic.' },
        { name: 'GrandBot', elo: 2200, quote: 'Calculate twice, move once.' },
      ],
    },
  ];

  const insertCat = db.prepare(`INSERT OR IGNORE INTO bot_categories (name) VALUES (?)`);
  const selectCat = db.prepare(`SELECT id FROM bot_categories WHERE name = ?`);
  const insertBot = db.prepare(`
    INSERT OR IGNORE INTO bots (category_id, name, elo, personality_quote)
    VALUES (?, ?, ?, ?)
  `);

  const awards = [
    { code: 'first_win', name: 'First Victory', description: 'Win your first rated or casual game.' },
    { code: 'ten_games', name: 'Veteran', description: 'Complete 10 games on ChessDB.' },
    { code: 'puzzle_solver_100', name: 'Tactician', description: 'Solve 100 tactical puzzles.' },
    { code: 'club_founder', name: 'Club Founder', description: 'Create a chess club.' },
    { code: 'streak_7', name: 'Week Warrior', description: 'Maintain a 7-day activity streak.' },
  ];

  const insertAward = db.prepare(`
    INSERT OR IGNORE INTO awards (code, name, description)
    VALUES (?, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const tc of timeControls) {
      insertTc.run(tc.label, tc.time_class, tc.base_seconds, tc.increment_seconds);
    }
    for (const cat of botCategories) {
      insertCat.run(cat.name);
      const { id: catId } = selectCat.get(cat.name);
      for (const b of cat.bots) {
        insertBot.run(catId, b.name, b.elo, b.quote);
      }
    }
    for (const a of awards) {
      insertAward.run(a.code, a.name, a.description);
    }
  });

  tx();
}
