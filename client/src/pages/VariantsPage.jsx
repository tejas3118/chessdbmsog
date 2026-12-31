import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { emitWithAck } from '../api/socket.js';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import './VariantsPage.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const VARIANTS = [
  { id: 'king_of_the_hill', name: 'King of the Hill', description: 'Win by moving your king legally to d4, d5, e4 or e5.' },
  { id: 'three_check', name: 'Three-check', description: 'Win by giving your opponent three checks.' },
  { id: 'chess960', name: 'Chess960', description: 'Play from a randomly selected legal back-rank arrangement.' },
];

export function VariantsPage() {
  const boardStyle = useBoardStyleProps();
  const navigate = useNavigate();
  const [controls, setControls] = useState([]);
  const [controlId, setControlId] = useState('');
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    apiFetch('/api/challenges/time-controls').then(data => {
      if (!live) return;
      const items = data.timeControls || [];
      setControls(items);
      setControlId(String(items[0]?.id || ''));
    }).catch(err => { if (live) setError(err.message); });
    return () => { live = false; };
  }, []);

  const handlers = useMemo(() => ({
    'game:start': data => {
      setSearching(false);
      navigate(`/game/${data.gameId}`);
    },
  }), [navigate]);
  useGameSocket(handlers);

  const toggleSearch = useCallback(async (variant) => {
    setBusy(true);
    setError('');
    try {
      if (searching) {
        await emitWithAck('queue:leave');
        setSearching(false);
      } else {
        const result = await emitWithAck('queue:join', {
          time_control_id: Number(controlId),
          variant,
          is_rated: false,
        });
        if (result?.matched && result.game) navigate(`/game/${result.game.gameId}`);
        else setSearching(variant);
      }
    } catch (err) {
      setError(err.message || 'Could not update the game search.');
    } finally {
      setBusy(false);
    }
  }, [searching, controlId, navigate]);

  useEffect(() => {
    if (!searching) return undefined;
    return () => { emitWithAck('queue:leave').catch(() => {}); };
  }, [searching]);

  return (
    <main className="variants-page">
      <div className="variants-board">
        <Chessboard position={START_FEN} arePiecesDraggable={false} {...boardStyle} />
      </div>
      <section className="variants-panel" aria-labelledby="variants-title">
        <h1 id="variants-title">Variants</h1>
        {VARIANTS.map(variant => <article className="variants-card" key={variant.id}>
          <h2>{variant.name}</h2>
          <p>{variant.description}</p>
          <p className="variants-note">Online · Unrated</p>
          <label htmlFor={`variant-time-${variant.id}`}>Time control</label>
          <select id={`variant-time-${variant.id}`} value={controlId} disabled={Boolean(searching || busy)}
            onChange={e => setControlId(e.target.value)}>
            {controls.map(tc => <option key={tc.id} value={tc.id}>{tc.label}</option>)}
          </select>
          <button type="button" className="btn btn-primary" disabled={!controlId || busy || Boolean(searching && searching !== variant.id)} onClick={() => toggleSearch(variant.id)}>
            {searching === variant.id ? 'Cancel search' : 'Find Game'}
          </button>
          {searching === variant.id && <p role="status">Searching for an opponent…</p>}
        </article>)}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
