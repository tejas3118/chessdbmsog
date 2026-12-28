export function createClubRepository(db) {
  return {
    findBySlug(slug) {
      return db
        .prepare(
          `SELECT c.*,
                  u.username AS owner_username,
                  (SELECT COUNT(*) FROM club_members cm WHERE cm.club_id = c.id) AS member_count
           FROM clubs c
           JOIN users u ON u.id = c.owner_id
           WHERE c.slug = ?`
        )
        .get(slug);
    },

    findById(id) {
      return db.prepare(`SELECT * FROM clubs WHERE id = ?`).get(id);
    },

    existsByNameOrSlug(name, slug) {
      return Boolean(
        db
          .prepare(`SELECT 1 FROM clubs WHERE LOWER(name) = LOWER(?) OR slug = ?`)
          .get(name, slug)
      );
    },

    create({ slug, name, description, countryCode, ownerId }) {
      const res = db
        .prepare(
          `INSERT INTO clubs (slug, name, description, country_code, owner_id)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(slug, name, description, countryCode || null, ownerId);
      // Note: trg_clubs_after_insert automatically adds owner to club_members with role='owner'
      return this.findById(Number(res.lastInsertRowid));
    },

    list({ q = '', sort = 'members', cursor = null, limit = 20 }) {
      const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
      const offset = cursor ? Math.max(0, Number(cursor) || 0) : 0;
      const where = q ? `WHERE LOWER(c.name) LIKE LOWER(?) OR LOWER(c.description) LIKE LOWER(?)` : '';
      const params = q ? [`%${q}%`, `%${q}%`] : [];
      const orderBy =
        sort === 'new'
          ? `ORDER BY c.created_at DESC, c.id DESC`
          : `ORDER BY member_count DESC, c.id ASC`;

      const rows = db
        .prepare(
          `SELECT c.id, c.slug, c.name, c.description, c.country_code, c.emblem_url, c.owner_id, c.created_at,
                  u.username AS owner_username,
                  COUNT(cm.user_id) AS member_count
           FROM clubs c
           JOIN users u ON u.id = c.owner_id
           LEFT JOIN club_members cm ON cm.club_id = c.id
           ${where}
           GROUP BY c.id
           ${orderBy}
           LIMIT ? OFFSET ?`
        )
        .all(...params, safeLimit + 1, offset);

      const hasMore = rows.length > safeLimit;
      const items = hasMore ? rows.slice(0, safeLimit) : rows;
      const nextCursor = hasMore ? String(offset + safeLimit) : null;
      return { items, nextCursor };
    },

    getMemberRole(clubId, userId) {
      if (!userId) return null;
      const row = db
        .prepare(`SELECT role FROM club_members WHERE club_id = ? AND user_id = ?`)
        .get(clubId, userId);
      return row ? row.role : null;
    },

    listMessages(clubId, limit = 50) {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
      return db
        .prepare(
          `SELECT m.id, m.club_id, m.sender_id AS user_id, m.body, m.created_at,
                  u.username, u.display_name, u.avatar_url
           FROM club_messages m
           JOIN users u ON u.id = m.sender_id
           WHERE m.club_id = ?
           ORDER BY m.created_at ASC, m.id ASC
           LIMIT ?`
        )
        .all(clubId, safeLimit);
    },

    createMessage(clubId, userId, body) {
      const res = db
        .prepare(
          `INSERT INTO club_messages (club_id, sender_id, body)
           VALUES (?, ?, ?)`
        )
        .run(clubId, userId, body);
      return db
        .prepare(
          `SELECT m.id, m.club_id, m.sender_id AS user_id, m.body, m.created_at,
                  u.username, u.display_name, u.avatar_url
           FROM club_messages m
           JOIN users u ON u.id = m.sender_id
           WHERE m.id = ?`
        )
        .get(Number(res.lastInsertRowid));
    },

    listMembers(clubId, limit = 100) {
      return db
        .prepare(
          `SELECT cm.user_id, cm.role, cm.joined_at,
                  u.username, u.display_name, u.title, u.country_code
           FROM club_members cm
           JOIN users u ON u.id = cm.user_id
           WHERE cm.club_id = ?
           ORDER BY
             CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END ASC,
             u.username ASC
           LIMIT ?`
        )
        .all(clubId, limit);
    },

    listLeaders(clubId) {
      return db
        .prepare(
          `SELECT cm.user_id, cm.role, u.username, u.display_name, u.title
           FROM club_members cm
           JOIN users u ON u.id = cm.user_id
           WHERE cm.club_id = ? AND cm.role IN ('owner', 'admin')
           ORDER BY CASE cm.role WHEN 'owner' THEN 0 ELSE 1 END, u.username ASC`
        )
        .all(clubId);
    },

    addMember(clubId, userId, role = 'member') {
      db.prepare(
        `INSERT OR IGNORE INTO club_members (club_id, user_id, role) VALUES (?, ?, ?)`
      ).run(clubId, userId, role);
    },

    removeMember(clubId, userId) {
      const res = db
        .prepare(`DELETE FROM club_members WHERE club_id = ? AND user_id = ?`)
        .run(clubId, userId);
      return res.changes > 0;
    },

    updateMemberRole(clubId, userId, role) {
      const res = db
        .prepare(`UPDATE club_members SET role = ? WHERE club_id = ? AND user_id = ?`)
        .run(role, clubId, userId);
      return res.changes > 0;
    },

    updateDescription(clubId, description) {
      db.prepare(`UPDATE clubs SET description = ? WHERE id = ?`).run(description, clubId);
      return this.findById(clubId);
    },

    listPosts(clubId, { cursor = null, limit = 20 }) {
      const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
      const cursorClause = cursor ? `AND cp.id < ?` : '';
      const params = cursor ? [clubId, Number(cursor), safeLimit + 1] : [clubId, safeLimit + 1];

      const rows = db
        .prepare(
          `SELECT cp.id, cp.club_id, cp.author_id, cp.body, cp.created_at,
                  u.username AS author_username, u.display_name AS author_display_name,
                  cm.role AS author_role
           FROM club_posts cp
           JOIN users u ON u.id = cp.author_id
           LEFT JOIN club_members cm ON cm.club_id = cp.club_id AND cm.user_id = cp.author_id
           WHERE cp.club_id = ? ${cursorClause}
           ORDER BY cp.id DESC
           LIMIT ?`
        )
        .all(...params);

      const hasMore = rows.length > safeLimit;
      const items = hasMore ? rows.slice(0, safeLimit) : rows;
      const nextCursor = hasMore && items.length > 0 ? String(items[items.length - 1].id) : null;
      return { items, nextCursor };
    },

    createPost({ clubId, authorId, body }) {
      const res = db
        .prepare(`INSERT INTO club_posts (club_id, author_id, body) VALUES (?, ?, ?)`)
        .run(clubId, authorId, body);
      return db
        .prepare(
          `SELECT cp.id, cp.club_id, cp.author_id, cp.body, cp.created_at,
                  u.username AS author_username, u.display_name AS author_display_name,
                  cm.role AS author_role
           FROM club_posts cp
           JOIN users u ON u.id = cp.author_id
           LEFT JOIN club_members cm ON cm.club_id = cp.club_id AND cm.user_id = cp.author_id
           WHERE cp.id = ?`
        )
        .get(Number(res.lastInsertRowid));
    },

    findPostById(postId, clubId) {
      return db
        .prepare(`SELECT * FROM club_posts WHERE id = ? AND club_id = ?`)
        .get(postId, clubId);
    },

    deletePost(postId, clubId) {
      const res = db
        .prepare(`DELETE FROM club_posts WHERE id = ? AND club_id = ?`)
        .run(postId, clubId);
      return res.changes > 0;
    },

    listClubsForUser(userId) {
      return db
        .prepare(
          `SELECT c.id, c.slug, c.name, c.country_code, cm.role, cm.joined_at,
                  (SELECT COUNT(*) FROM club_members m WHERE m.club_id = c.id) AS member_count
           FROM club_members cm
           JOIN clubs c ON c.id = cm.club_id
           WHERE cm.user_id = ?
           ORDER BY c.name ASC`
        )
        .all(userId);
    },
  };
}
