Follow PROJECT_RULES.md. Task: redesign only the app shell (Layout.jsx, sidebar and styles). Do not change page content.

1. The sidebar is ~220px, text only. Make it ~160px with an SVG icon and label per link, plus a button to collapse it to icons only.
2. Keep every existing link and role check. Put admin links in their own group. The sidebar must scroll so "Manage users" is never cut off.
3. Pin Profile, Settings and Log out to the bottom, plus Notifications if it already exists.
4. Remove the desktop top header and move anything useful from it into the sidebar. Keep the mobile menu working.
5. Add a search box for users and clubs: GET /api/search?q=, max 10 results each, clicking a result opens its page.

Done when:
- All links work for a normal user and an admin.
- Nothing is cut off at 1366x768.
- Collapse works and search returns results.
- Existing tests pass.