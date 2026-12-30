import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function LessonDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [lesson, setLesson] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/lessons/${id}`)
      .then((d) => setLesson(d.lesson || null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleComplete = async () => {
    if (!user || !lesson) return;
    await apiFetch(`/api/lessons/${lesson.id}/complete`, { method: 'POST' });
    setLesson((prev) => (prev ? { ...prev, completed: true } : prev));
  };

  if (loading) return <div className="card">Loading lesson...</div>;
  if (!lesson) return <div className="card">Lesson not found.</div>;

  const isPlaylist = lesson.playlist_id.startsWith('PL') || lesson.playlist_id.length > 14;
  const embedSrc = isPlaylist
    ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(lesson.playlist_id)}`
    : `https://www.youtube.com/embed/${encodeURIComponent(lesson.playlist_id)}`;

  return (
    <div className="dash-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Link to="/learn" className="btn btn-secondary">← Back</Link>
          <h1 style={{ margin: 0 }}>{lesson.title}</h1>
        </div>
        {user && (
          <button
            type="button"
            className={`btn ${lesson.completed ? 'btn-secondary' : 'btn-primary'}`}
            disabled={lesson.completed}
            onClick={handleComplete}
          >
            {lesson.completed ? 'Completed ✓' : 'Mark complete'}
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9' }}>
          <iframe
            src={embedSrc}
            title={lesson.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
          {lesson.level} · {lesson.category}
        </div>
        <p style={{ margin: 0 }}>{lesson.description}</p>
      </div>
    </div>
  );
}
