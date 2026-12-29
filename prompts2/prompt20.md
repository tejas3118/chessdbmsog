Bug in Play Coach: the coach never moves (I play Black, White never starts) and only the greeting line shows.
- Find the root cause: check browser console, Stockfish worker path/loading, UCI messages (uci, isready, position, go, bestmove) and turn logic.
- The coach must move first when it is White and reply after every player move, at all 3 levels.
- After every move, react with a line based on the event (great, mistake, blunder, check, capture, start, end) from coach_lines. Seed several lines per coach and event; no immediate repeats.
Play a few moves as White and as Black to verify, then tell me the cause.

Replace the placeholder coach avatars using DiceBear (@dicebear/core + collection), style "avataaars", generated locally.
- Give each of the 8 coaches a clearly different hair, skin tone, clothes, glasses/beard/hat matching their personality.
- Each needs neutral, happy and shocked versions (change only eyes, eyebrows, mouth).
- Use them everywhere the coach appears. Make them larger in the game screen.
Show all 8 and confirm the licence in the README.