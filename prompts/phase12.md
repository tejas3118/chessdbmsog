Phase 12 only.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/social_community.md (clubs part), and the clubs/club_members/club_posts tables.

SERVER
- Clubs: POST /api/clubs {name, description, country_code?} (slug generated from the name, unique); GET /api/clubs?q=&sort=members|new&cursor= (member counts computed in SQL); GET /api/clubs/:slug (about, leaders, members preview, member count, whether the caller is a member and with which role); POST /api/clubs/:slug/join and /leave (the owner cannot leave); PATCH /api/clubs/:slug (owner/admin: description); member management by owner/admin: promote/demote/remove (admin cannot touch the owner; an admin cannot demote another admin).
- Club posts (members only; this is the "chat is locked for non-members" rule from the requirements): GET/POST /api/clubs/:slug/posts (paginated), DELETE own post or any post as club admin/owner. Non-members get 403 CLUB_MEMBERS_ONLY.
- Permission checks in a middleware (loadClub, requireClubRole), not scattered in handlers.
CLIENT
- /clubs (search + list + "Create club"), /club/:slug (tabs: About, Members with role badges, Posts with a composer for members; non-members see a "Join this club to view posts" locked state), "My clubs" on the profile page.

TESTS: non-member cannot read or write posts; the creation trigger makes the owner a member; the owner cannot leave; an admin cannot demote or remove the owner; deleting a club cascades members and posts; duplicate club name gives 409.

DONE WHEN: all flows work in the browser with two users. Update docs/PROGRESS.md. Do not start phase 13.