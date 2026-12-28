Follow PROJECT_RULES.md. Task: improve Settings, Login and Register. Do not touch puzzles.

Settings (Board/Gameplay section, saved in user_preferences):
1. Sound: on/off switch, using the existing play_sounds column.
2. Volume: 0-100 slider (sound_volume), disabled when sound is off, plays a test sound on release.
3. Premove switch (allow_premoves): in live and bot games, I can choose one move during the opponent's turn. Highlight it, play it on my turn only if legal, else cancel. Right-click cancels. The server still validates it.
4. Auto-queen switch (auto_queen): on = promote to queen instantly; off = show a Queen/Rook/Bishop/Knight picker.
5. Validate on the server, save with a clear "Saved" or error message, and apply without reloading.

Login and Register:
6. Eye button to show/hide each password field, usable by keyboard.
7. Register: strength bar (Weak/Medium/Strong) with a short hint, matching the server's password rules.
8. Login: "Remember me" checkbox. Ticked: cookie lasts 30 days. Unticked: cookie ends with the browser session. Keep httpOnly and sameSite.
9. Wrong password shows a clear message under the form.

Layout: one centred card, rows with label and short description on the left and the control on the right. Any attached images are layout references only; do not copy logos, icons or images.

Add tests for saving settings and for Remember me.

Done when:
- Settings remain after logout and login.
- Each setting visibly changes game behaviour.
- It fits 1366x768 and small screens.
- All tests pass.