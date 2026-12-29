Fix Play Coach (client/src/pages/PlayCoachPage.jsx).

1. VOICES: use kokoro-js on the server (model onnx-community/Kokoro-82M-v1.0-ONNX, dtype q8). Store voice_id per coach in a new migration:
   Female: Pip af_heart, Tara af_bella, Nyx af_nicole, Meera bf_emma.
   Male: Rohan am_puck, Viktor am_michael, Professor Iyer bm_george, Kabir am_fenrir.
   - A script pre-generates audio for all intros and coach lines.
   - The after-game summary is generated on demand and cached.
   - Use this audio in Play Coach, Settings and GameOverModal. Fall back to browser speech only if it fails.
   - Add the model cache to .gitignore. Keep the licence note in the README.
2. TIMING: judge my move, let the audio finish (max 4s), then the coach moves. Never overlap or cut lines. Mute stops audio.
3. JUDGING: compare Stockfish evaluation before and after my move, at fixed depth, not the weakened opponent settings. Loss 300+ cp = blunder, 100-299 = mistake, best move = great. Handle mate.
4. LINES: new migration (don't edit 010) with 3+ distinct lines per coach, event and level, matching personality. Never repeat the last 5.
5. BUG: /bot-move and /bot-reply return data.gameOver.result and data.gameOver.termination, not data.result. Fix both.

Test all 8 voices and confirm each sounds different. Tell me how to run the audio script.