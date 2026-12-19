import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function JoinChallengePage() {
  const { token } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/challenges/link/${encodeURIComponent(token)}`)
      .then((data) => setChallenge(data.challenge))
      .catch((err) => setError(err.message || 'Challenge not found or expired.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleAccept = async () => {
    if (!challenge) return;
    setAccepting(true);
    setError('');
    try {
      const data = await apiFetch(`/api/challenges/${challenge.id}/accept`, {
        method: 'POST',
      });
      if (data.game?.gameId) {
        navigate(`/game/${data.game.gameId}`);
      }
    } catch (err) {
      setError(err.message || 'Could not accept challenge.');
      setAccepting(false);
    }
  };

  if (loading) return <div className="card">Loading challenge...</div>;

  if (error && !challenge) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Challenge Unavailable</h1>
        <p className="alert alert-error">{error}</p>
        <Link to="/play" className="btn btn-secondary">
          Go to Play Lobby
        </Link>
      </div>
    );
  }

  const isCreator = user?.id === challenge?.creator_id;

  return (
    <div className="card" style={{ maxWidth: 460, margin: '0 auto' }}>
      <h1 style={{ marginTop: 0 }}>Game Challenge</h1>
      {error && <div className="alert alert-error">{error}</div>}
      <p>
        <strong>{challenge.creator_username}</strong> invited you to a{' '}
        <strong>{challenge.time_control_label}</strong>{' '}
        ({challenge.is_rated ? 'Rated' : 'Casual'}) game.
      </p>
      {isCreator ? (
        <p style={{ color: 'var(--text-secondary)' }}>
          Share this URL with your friend so they can accept.
        </p>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          disabled={accepting}
          onClick={handleAccept}
        >
          {accepting ? 'Starting game...' : 'Accept & Play'}
        </button>
      )}
    </div>
  );
}
