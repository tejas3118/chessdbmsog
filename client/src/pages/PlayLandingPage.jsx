import { Link } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BOARD_LIGHT = { backgroundColor: '#ebecd0' };
const BOARD_DARK = { backgroundColor: '#779556' };

export function PlayLandingPage() {
  const { user } = useAuth();

  const cards = [
    {
      title: 'Play Online',
      subtitle: 'Play vs a person of similar skill',
      to: '/play/online',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#facc15" strokeWidth="2" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="#facc15" fillOpacity="0.25" />
        </svg>
      ),
    },
    {
      title: 'Play Bots',
      subtitle: 'Challenge a bot from Easy to Master',
      to: '/play/computer',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="8" width="16" height="12" rx="2" />
          <path d="M12 2v6M9 14h.01M15 14h.01" />
        </svg>
      ),
    },
    {
      title: 'Play Coach',
      subtitle: 'Learn as you play a game with Coach',
      to: '/play/computer?mode=coach',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
      ),
    },
    {
      title: 'Play a Friend',
      subtitle: 'Invite a friend to a game of chess',
      to: '/friends',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      title: 'Tournaments',
      subtitle: 'Join an Arena where anyone can win',
      to: '/play/online?tournaments=1',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" aria-hidden="true">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v6a6 6 0 0 1-12 0V4zM9 20h6M12 16v4" />
        </svg>
      ),
    },
  ];

  return (
    <div className="play-landing">
      <div className="play-landing-board-col">
        <div className="play-landing-player">
          <Avatar name="Opponent" size={32} shape="square" />
          <span className="play-landing-name">Opponent</span>
        </div>

        <div className="play-landing-board">
          <Chessboard
            id="play-landing-board"
            position={START_FEN}
            arePiecesDraggable={false}
            showBoardNotation={true}
            customLightSquareStyle={BOARD_LIGHT}
            customDarkSquareStyle={BOARD_DARK}
          />
        </div>

        <div className="play-landing-player">
          <Avatar url={user?.avatar_url} name={user?.username || 'Player'} size={32} shape="square" />
          <span className="play-landing-name">{user?.username || 'Player'}</span>
          {user?.country_code && (
            <span
              className={`fi fi-${user.country_code.toLowerCase()}`}
              title={user.country_code.toUpperCase()}
              aria-label={user.country_code.toUpperCase()}
            />
          )}
        </div>
      </div>

      <section className="card play-landing-panel" aria-label="Play Chess">
        <div className="play-landing-header">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#81b64c" strokeWidth="2" aria-hidden="true">
            <polygon points="6 4 20 12 6 20 6 4" fill="#81b64c" fillOpacity="0.22" />
          </svg>
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Play Chess</h1>
        </div>

        <div className="play-landing-cards">
          {cards.map((c) =>
            c.disabled ? (
              <button
                key={c.title}
                type="button"
                disabled
                className="play-landing-card disabled"
                title={`${c.title} — Soon`}
              >
                <span className="play-landing-card-icon">{c.icon}</span>
                <span className="play-landing-card-text">
                  <strong>
                    {c.title} <small className="nav-soon">Soon</small>
                  </strong>
                  <span>{c.subtitle}</span>
                </span>
              </button>
            ) : (
              <Link key={c.title} to={c.to} className="play-landing-card">
                <span className="play-landing-card-icon">{c.icon}</span>
                <span className="play-landing-card-text">
                  <strong>{c.title}</strong>
                  <span>{c.subtitle}</span>
                </span>
              </Link>
            )
          )}
        </div>
      </section>
    </div>
  );
}
