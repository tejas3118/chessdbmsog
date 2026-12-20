export function createBotRepository(db) {
  return {
    listCategoriesWithBots() {
      const categories = db
        .prepare(`SELECT id, name FROM bot_categories ORDER BY id ASC`)
        .all();
      const bots = db
        .prepare(
          `SELECT id, category_id, name, elo, personality_quote
           FROM bots
           ORDER BY elo ASC, id ASC`
        )
        .all();

      const byCat = new Map();
      for (const c of categories) {
        byCat.set(c.id, { ...c, bots: [] });
      }
      for (const b of bots) {
        const cat = byCat.get(b.category_id);
        if (cat) cat.bots.push(b);
      }
      return [...byCat.values()];
    },

    findBotById(id) {
      return db
        .prepare(
          `SELECT b.id, b.category_id, b.name, b.elo, b.personality_quote,
                  bc.name AS category_name
           FROM bots b
           JOIN bot_categories bc ON bc.id = b.category_id
           WHERE b.id = ?`
        )
        .get(Number(id));
    },
  };
}
