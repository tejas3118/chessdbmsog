# ChessDB

ChessDB is an ad-free chess platform and DBMS course project. It uses SQLite
with raw SQL for accounts, games, ratings, puzzles, clubs and moderation.
The React client connects to an Express and Socket.IO server.

## Setup on Windows

Install Git and Node.js 20.19 or newer. In PowerShell, clone the repository
and enter it.

```powershell
git clone https://github.com/tejas3118/chessdbmsog.git
cd chessdbmsog
npm --prefix server install
npm --prefix client install
```

Copy the example environment file and generate a random session secret.
Run these commands from the repository root.

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$secret = [Convert]::ToBase64String($bytes)
$example = Get-Content -Raw server/.env.example
$config = $example.Replace('change-me-generate-a-long-random-string', $secret)
[System.IO.File]::WriteAllText((Join-Path (Resolve-Path server).Path '.env'), $config, (New-Object System.Text.UTF8Encoding($false)))
Remove-Variable secret, config, bytes
npm --prefix server run db:reset
```

The reset creates the schema and development seed. It deletes the database at
`DB_PATH`. Use it only with disposable data. Keep `server/.env` private.

### Start both servers

Open two PowerShell terminals in the repository root and run one command in
each. Leave both running.

```powershell
# Terminal 1
npm --prefix server run dev
```

```powershell
# Terminal 2
npm --prefix client run dev
```

Open [http://localhost:5173](http://localhost:5173). The API runs on port
4000. Stop either process with Ctrl+C.

If a port is already in use, stop the process using it or adjust the server
port, client origin and Vite proxy target together in the local configuration.

### Development accounts

The seed includes `alice`, `bob`, `mod` and `admin`. Their development-only
password is `Password123!`. These accounts are for local demonstrations.
Do not deploy the development seed or its credentials to production.

### Optional puzzle import

Download and extract the [Lichess puzzle CSV](https://database.lichess.org/#puzzles).
From the root, replace the path below with the extracted CSV path.

```powershell
npm --prefix server run puzzles:import -- "C:\path\to\lichess_db_puzzle.csv" 20000
npm --prefix server run puzzles:daily
npm --prefix server run puzzles:seed
```
To export your local puzzles to `seed/puzzles.csv`, run `npm --prefix server run puzzles:export`.

## Checks and demonstrations

```powershell
npm --prefix server test
npm --prefix client test
npm --prefix client run build
npm --prefix server run db:check
npm --prefix server run docs:check-map
npm --prefix server run demo:acid
npm --prefix server run demo:concurrency
npm --prefix server run demo:index
```

See the [DBMS report pack](docs/DBMS_REPORT_PACK.md) and
[syllabus map](docs/SYLLABUS_MAP.md) for results and explanations.

## Project structure

- `client/` React pages, board, engine worker and tests
- `server/` API, sockets, services, repositories, migrations, seeds and tests
- `docs/` DBMS design, queries, decisions and report
- `requirements/` requirements and feature notes
- `prompts/` phase instructions

## Licenses and attribution

- [Lichess database](https://database.lichess.org/) exports, including puzzles,
  are CC0.
- The default pieces bundled by react-chessboard credit Cburnett's
  [Wikimedia chess pieces](https://commons.wikimedia.org/w/index.php?curid=1499810)
  under CC BY-SA 3.0. The library's MIT notice is in
  [REACT_CHESSBOARD_LICENSE.txt](docs/REACT_CHESSBOARD_LICENSE.txt).
- Chess sounds are synthesized with Web Audio in `chessSounds.js`.
  No recorded sound files are bundled.
- The bundled [Stockfish.js](https://github.com/nmrugg/stockfish.js) engine is
  GPL-3.0. The vendored files are from stockfish 19.0.2. See
  [COPYING](client/public/engine/COPYING.txt) and the upstream source repository
  for source and build instructions.
- Other libraries retain their respective licenses in their npm packages.
