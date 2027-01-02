import { normalizeScoreForWhite, parseUciLine } from './parseInfo.js';

function getTurnFromFen(fen) {
  const parts = String(fen).trim().split(/\s+/);
  return parts[1] === 'b' ? 'b' : 'w';
}

export function createStockfishEngine(workerPath = '/engine/stockfish-19-lite-single.js') {
  let worker = null;
  let initialized = false;
  let initPromise = null;

  let currentJob = null; // { turn, linesByPv, resolve, reject, cancelled }
  let queue = Promise.resolve();
  const waiters = [];

  function send(cmd) {
    if (!worker) throw new Error('Stockfish worker is not running');
    worker.postMessage(cmd);
  }

  function waitForLine(predicate, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = waiters.indexOf(entry);
        if (idx !== -1) waiters.splice(idx, 1);
        reject(new Error('Stockfish handshake timeout'));
      }, timeoutMs);

      const entry = {
        predicate,
        resolve: (line) => {
          clearTimeout(timer);
          resolve(line);
        },
      };
      waiters.push(entry);
    });
  }

  function handleMessage(ev) {
    const line = typeof ev.data === 'string' ? ev.data : String(ev.data || '');

    for (let i = waiters.length - 1; i >= 0; i--) {
      if (waiters[i].predicate(line)) {
        const [w] = waiters.splice(i, 1);
        w.resolve(line);
      }
    }

    if (!currentJob) return;

    const parsed = parseUciLine(line);
    if (!parsed) return;

    if (parsed.type === 'info' && !currentJob.cancelled) {
      const norm = normalizeScoreForWhite(parsed, currentJob.turn);
      currentJob.linesByPv.set(norm.multipv, norm);
      if (typeof currentJob.onProgress === 'function') {
        const snapshot = [...currentJob.linesByPv.values()].sort(
          (a, b) => a.multipv - b.multipv
        );
        currentJob.onProgress(snapshot);
      }
    } else if (parsed.type === 'bestmove') {
      const job = currentJob;
      currentJob = null;
      const lines = [...job.linesByPv.values()].sort((a, b) => a.multipv - b.multipv);
      job.resolve({ lines, bestmove: parsed.bestmove, cancelled: job.cancelled });
    }
  }

  async function init() {
    if (initialized && worker) return;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      worker = new Worker(workerPath);
      worker.onmessage = handleMessage;
      worker.onerror = (err) => {
        if (currentJob) {
          const job = currentJob;
          currentJob = null;
          job.reject(new Error(err?.message || 'Stockfish worker error'));
        }
      };

      const uciOk = waitForLine((l) => l.trim() === 'uciok');
      send('uci');
      await uciOk;

      const readyOk = waitForLine((l) => l.trim() === 'readyok');
      send('isready');
      await readyOk;

      initialized = true;
    })();

    try {
      await initPromise;
    } finally {
      initPromise = null;
    }
  }

  async function setOption(name, value) {
    await init();
    send(`setoption name ${name} value ${value}`);
  }

  function stop() {
    if (currentJob && worker) {
      currentJob.cancelled = true;
      send('stop');
    }
  }

  function evaluate({ fen, depth = 14, movetime = null, multiPv = 3, onProgress = null }) {
    // Cancel any running search first
    stop();

    const run = queue.then(async () => {
      await init();
      send(`setoption name MultiPV value ${multiPv}`);
      const readyOk = waitForLine((l) => l.trim() === 'readyok');
      send('isready');
      await readyOk;

      return new Promise((resolve, reject) => {
        currentJob = {
          turn: getTurnFromFen(fen),
          linesByPv: new Map(),
          onProgress,
          cancelled: false,
          resolve,
          reject,
        };
        send(`position fen ${fen}`);
        if (movetime != null && depth != null) {
          send(`go depth ${depth} movetime ${movetime}`);
        } else if (movetime != null) {
          send(`go movetime ${movetime}`);
        } else {
          send(`go depth ${depth}`);
        }
      });
    });

    queue = run.catch(() => {});
    return run;
  }

  function terminate() {
    if (currentJob) {
      currentJob.cancelled = true;
      currentJob.resolve({ lines: [], bestmove: null, cancelled: true });
      currentJob = null;
    }
    if (worker) {
      worker.terminate();
      worker = null;
    }
    initialized = false;
    initPromise = null;
  }

  return {
    init,
    setOption,
    evaluate,
    stop,
    terminate,
  };
}
