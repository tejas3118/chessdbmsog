import { useNavigate } from 'react-router-dom';
import { findOpening } from '../../utils/analysisHelpers.js';

function TimeClassIcon({ timeClass }) {
  const props = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };
  if (timeClass === 'bullet') {
    return (
      <svg {...props} style={{ color: '#e6b800' }}>
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    );
  }
  if (timeClass === 'blitz') {
    return (
      <svg {...props} style={{ color: '#f0c419' }}>
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    );
  }
  return (
    <svg {...props} style={{ color: '#81b64c' }}>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  );
}

function formatUtcToLocalDate(utcStr) {
  if (!utcStr) return '—';
  const iso = utcStr.includes('T') ? utcStr : `${utcStr.replace(' ', 'T')}Z`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return utcStr;
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function PlayerRow({ color, name, rating, avatarUrl, countryCode }) {
  return (
    <div className="gh-player-row">
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="gh-avatar" />
      ) : (
        <span className="gh-avatar gh-avatar-placeholder" aria-hidden="true">
          {(name || '?')[0].toUpperCase()}
        </span>
      )}
      <span
        className={`gh-color-sq ${color === 'w' ? 'white' : 'black'}`}
        aria-hidden="true"
      />
      <span className="gh-player-name">{name}</span>
      {rating != null && <span className="gh-rating">({rating})</span>}
      {countryCode && (
        <span
          className={`fi fi-${countryCode.toLowerCase()}`}
          title={countryCode.toUpperCase()}
          aria-label={countryCode.toUpperCase()}
        />
      )}
    </div>
  );
}

export function GameHistoryTable({ games }) {
  const navigate = useNavigate();

  const handleDownloadPgn = (e, g) => {
    e.stopPropagation();
    const blob = new Blob([g.pgn || ''], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chessdb-game-${g.id}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="gh-table-wrap">
      <table className="gh-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Players</th>
            <th>Result</th>
            <th>Accuracy</th>
            <th className="gh-col-hide-sm">Moves</th>
            <th className="gh-col-hide-sm">Date</th>
            <th aria-label="Download PGN" />
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const opening = g.opening_moves
              ? findOpening(g.opening_moves.split(' '))
              : null;
            const tooltip = opening
              ? `${opening.eco} ${opening.name}`
              : g.termination || undefined;

            const whiteName = g.white_username || g.bot_name || 'Bot';
            const blackName = g.black_username || g.bot_name || 'Bot';
            const whiteRating = g.white_username ? g.white_rating : g.bot_elo;
            const blackRating = g.black_username ? g.black_rating : g.bot_elo;

            const topScore =
              g.result === '1-0' ? '1' : g.result === '0-1' ? '0' : '½';
            const botScore =
              g.result === '1-0' ? '0' : g.result === '0-1' ? '1' : '½';

            const badge =
              g.user_result === 'win'
                ? { char: '+', cls: 'win' }
                : g.user_result === 'loss'
                ? { char: '-', cls: 'loss' }
                : { char: '=', cls: 'draw' };

            const userAcc =
              g.user_color === 'white' ? g.white_accuracy : g.black_accuracy;
            const moveCount = Math.ceil((g.ply_count || 0) / 2);

            return (
              <tr
                key={g.id}
                className="gh-row"
                title={tooltip}
                onClick={() => navigate(`/game/${g.id}/replay`)}
              >
                <td>
                  <div className="gh-time-cell">
                    <TimeClassIcon timeClass={g.time_class} />
                    <span>{g.time_control_label}</span>
                  </div>
                </td>
                <td>
                  <div className="gh-players-cell">
                    <PlayerRow
                      color="w"
                      name={whiteName}
                      rating={whiteRating}
                      avatarUrl={g.white_avatar_url}
                      countryCode={g.white_country_code}
                    />
                    <PlayerRow
                      color="b"
                      name={blackName}
                      rating={blackRating}
                      avatarUrl={g.black_avatar_url}
                      countryCode={g.black_country_code}
                    />
                  </div>
                </td>
                <td>
                  <div className="gh-result-cell">
                    <div className="gh-scores">
                      <span>{topScore}</span>
                      <span>{botScore}</span>
                    </div>
                    <span className={`gh-res-badge ${badge.cls}`}>
                      {badge.char}
                    </span>
                  </div>
                </td>
                <td>
                  {userAcc != null ? (
                    <span className="gh-acc">{Number(userAcc).toFixed(1)}%</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary gh-review-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/game/${g.id}/review`);
                      }}
                    >
                      Review
                    </button>
                  )}
                </td>
                <td className="gh-col-hide-sm">{moveCount}</td>
                <td className="gh-col-hide-sm gh-date">
                  {formatUtcToLocalDate(g.started_at)}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-secondary gh-pgn-btn"
                    title="Download PGN"
                    aria-label={`Download PGN for game ${g.id}`}
                    onClick={(e) => handleDownloadPgn(e, g)}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
