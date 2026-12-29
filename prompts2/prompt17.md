Read PROJECT_RULES.md first. Task: rebuild our Settings page to look like screenshot 1, and the gear menu to look like screenshot 2.

BEFORE CODING
Check the existing settings, logout and sidebar code. Reuse it. Every setting that works now must keep working: move it into the matching section, don't remove or rewrite it.

SETTINGS PAGE
- Header: gear icon + "Settings".
- Left nav with icons and a "Search Settings" box (filters nav items): Board & Pieces, Gameplay, Profile, Interface, Social, Coach, Notifications, Account, Membership, Accessibility. Highlight the active item.
- Sections with no existing features show the title + "Coming soon".

BOARD & PIECES (default section)
- Subtitle: "Customize the look and feel of your chess set."
- Tabs: Boards, Pieces, Sounds. Pieces and Sounds: show existing options, else "Coming soon".
- Boards tab: "All Boards" dropdown, a "Rewards" swatch grid (locked, lock icon, tooltip "Coming soon") and a "Standard" swatch grid (green, wood, tan, ice blue, dark, blue, pink, purple). Selected swatch has a border and tick. Scrollable panel.
- Right side: live preview board in the starting position, using our existing board component. Below it, cards with the current board and piece set names.
- Cancel and Save buttons, disabled until something changes. Save applies the board colour to all boards and persists it (existing storage, else localStorage). Cancel reverts.

GEAR MENU (bottom of sidebar)
Popup: All Settings (opens this page), Customize Sidebar (coming soon), Light UI (use existing toggle if present, else coming soon), Collapse (use existing sidebar collapse, else add it), Help & Support (coming soon), Log Out.
Log Out must use the existing logout logic. Remove any other separate logout button.

RULES
- No fake functionality: unbuilt items say "Coming soon".
- Use our own name and logo, and existing or free open-licensed pieces and sounds.
- Keep the data in config arrays so features can be added later.
- Don't touch game logic, puzzles or the Coach feature.

MUST WORK
Test Save (persists after refresh), Cancel, search, tabs, nav, Collapse and Log Out. Fix any failures or console errors, then list files changed.