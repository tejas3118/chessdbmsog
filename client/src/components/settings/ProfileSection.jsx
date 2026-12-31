import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import LinkExt from '@tiptap/extension-link';
import { apiFetch } from '../../api/client.js';

function DefaultPawnAvatar({ size = 120 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" style={{ background: '#e8e6e1', borderRadius: 10, display: 'block' }}>
      <circle cx="60" cy="38" r="16" fill="#9e9b95" />
      <path d="M 44 54 Q 60 48 76 54 L 72 78 L 86 96 L 34 96 L 48 78 Z" fill="#9e9b95" />
      <rect x="30" y="96" width="60" height="8" rx="3" fill="#84817a" />
    </svg>
  );
}

const COUNTRIES = [
  ['', '--'],
  ['IN', 'India'],
  ['US', 'United States'],
  ['GB', 'United Kingdom'],
  ['CA', 'Canada'],
  ['DE', 'Germany'],
  ['FR', 'France'],
  ['ES', 'Spain'],
  ['RU', 'Russia'],
  ['CN', 'China'],
  ['JP', 'Japan'],
  ['BR', 'Brazil'],
  ['AU', 'Australia'],
];

const LANGUAGES = ['', 'English', 'Hindi', 'Spanish', 'French', 'German', 'Russian', 'Chinese'];
const CONTENT_LANGUAGES = ['', 'My Language Only', 'All Languages'];
const TIMEZONES = ['', 'Asia/Kolkata (+05:30)', 'UTC (+00:00)', 'America/New_York (-05:00)', 'Europe/London (+00:00)', 'Europe/Berlin (+01:00)'];
const OTB_TYPES = ['', 'FIDE', 'USCF', 'National'];

export function ProfileSection({ user, refreshMe, onNotice }) {
  const fileInputRef = useRef(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [bio, setBio] = useState('');

  const [editingUsername, setEditingUsername] = useState(false);
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [location, setLocation] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [language, setLanguage] = useState('');
  const [contentLanguage, setContentLanguage] = useState('');
  const [timezone, setTimezone] = useState('');
  const [otbType, setOtbType] = useState('');
  const [otbRating, setOtbRating] = useState('');
  const [aboutMe, setAboutMe] = useState('');

  const editor = useEditor({
    extensions: [StarterKit, Underline, LinkExt.configure({ openOnClick: false })],
    content: '',
    onUpdate: ({ editor: ed }) => {
      setAboutMe(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!user) return;
    setBio(user.bio || '');
    setUsername(user.username || '');
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setLocation(user.location || '');
    setCountryCode(user.country_code || '');
    setLanguage(user.language || '');
    setContentLanguage(user.content_language || '');
    setTimezone(user.timezone || '');
    setOtbType(user.otb_type || '');
    setOtbRating(user.otb_rating != null ? String(user.otb_rating) : '');
    const html = user.about_me || '';
    setAboutMe(html);
    if (editor && editor.getHTML() !== html) {
      editor.commands.setContent(html, false);
    }
    setAvatarFile(null);
    setAvatarPreview('');
    setEditingUsername(false);
  }, [user, editor]);

  const publicDirty = Boolean(avatarFile) || bio !== (user?.bio || '');
  const detailsDirty =
    username !== (user?.username || '') ||
    firstName !== (user?.first_name || '') ||
    lastName !== (user?.last_name || '') ||
    location !== (user?.location || '') ||
    countryCode !== (user?.country_code || '') ||
    language !== (user?.language || '') ||
    contentLanguage !== (user?.content_language || '') ||
    timezone !== (user?.timezone || '') ||
    otbType !== (user?.otb_type || '') ||
    otbRating !== (user?.otb_rating != null ? String(user.otb_rating) : '') ||
    aboutMe !== (user?.about_me || '');

  const handleSavePublic = async (e) => {
    e.preventDefault();
    onNotice({ type: '', text: '' });
    try {
      if (avatarFile) {
        const fd = new FormData();
        fd.append('avatar', avatarFile);
        const res = await fetch('/api/users/me/avatar', {
          method: 'POST',
          credentials: 'include',
          body: fd,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error?.message || 'Avatar upload failed.');
        }
      }
      if (bio !== (user?.bio || '')) {
        await apiFetch('/api/users/me', {
          method: 'PATCH',
          body: JSON.stringify({ bio: bio || null }),
        });
      }
      await refreshMe();
      onNotice({ type: 'success', text: 'Saved' });
    } catch (err) {
      onNotice({ type: 'error', text: err.message || 'Save failed.' });
    }
  };

  const handleCancelPublic = () => {
    setAvatarFile(null);
    setAvatarPreview('');
    setBio(user?.bio || '');
    onNotice({ type: '', text: '' });
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    onNotice({ type: '', text: '' });
    try {
      const payload = {
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        location: location.trim() || null,
        country_code: countryCode || null,
        language: language || null,
        content_language: contentLanguage || null,
        timezone: timezone || null,
        otb_type: otbType || null,
        otb_rating: otbRating !== '' ? Number(otbRating) : null,
        about_me: aboutMe || null,
      };
      if (username !== (user?.username || '')) {
        payload.username = username.trim();
      }
      await apiFetch('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await refreshMe();
      setEditingUsername(false);
      onNotice({ type: 'success', text: 'Saved' });
    } catch (err) {
      onNotice({ type: 'error', text: err.message || 'Save failed.' });
    }
  };

  const handleCancelDetails = () => {
    if (!user) return;
    setUsername(user.username || '');
    setFirstName(user.first_name || '');
    setLastName(user.last_name || '');
    setLocation(user.location || '');
    setCountryCode(user.country_code || '');
    setLanguage(user.language || '');
    setContentLanguage(user.content_language || '');
    setTimezone(user.timezone || '');
    setOtbType(user.otb_type || '');
    setOtbRating(user.otb_rating != null ? String(user.otb_rating) : '');
    const html = user.about_me || '';
    setAboutMe(html);
    if (editor) editor.commands.setContent(html, false);
    setEditingUsername(false);
    onNotice({ type: '', text: '' });
  };

  const plainText = editor ? editor.getText().trim() : '';
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const charCount = editor ? editor.getText().length : 0;
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || user?.display_name || '';

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      {/* Public Profile */}
      <form onSubmit={handleSavePublic} style={{ display: 'grid', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: '0 0 0.25rem' }}>Public Profile</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Edit your profile, change your avatar, and choose your language. Everything here will be visible on your public profile.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setAvatarFile(f);
                setAvatarPreview(URL.createObjectURL(f));
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Click to change avatar"
              style={{ padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', borderRadius: 10, overflow: 'hidden' }}
            >
              {avatarPreview || user?.avatar_url ? (
                <img
                  src={avatarPreview || user.avatar_url}
                  alt="Profile avatar"
                  style={{ width: 120, height: 120, objectFit: 'cover', display: 'block', borderRadius: 10 }}
                />
              ) : (
                <DefaultPawnAvatar size={120} />
              )}
            </button>
          </div>

          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: '0.4rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem', fontWeight: 700 }}>
              <span>{user?.username}</span>
              {countryCode && <span className={`fi fi-${countryCode.toLowerCase()}`} />}
            </div>
            {fullName && <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{fullName}</div>}
            <textarea
              rows={3}
              maxLength={50}
              placeholder="Your short bio will appear next to your avatar."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{bio.length}/50</div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
              <button type="button" className="btn btn-secondary" disabled={!publicDirty} onClick={handleCancelPublic}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!publicDirty}>
                Save
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Details + About Me */}
      <form onSubmit={handleSaveDetails} style={{ display: 'grid', gap: '1.25rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
        <h2 style={{ margin: 0 }}>Details</h2>

        <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '0.85rem 1rem', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Join Date</span>
          <span>{user?.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</span>

          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Username</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {editingUsername ? (
              <input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={20} />
            ) : (
              <span>{username}</span>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setEditingUsername((v) => !v)}>
              {editingUsername ? 'Done' : 'Change'}
            </button>
          </div>

          <label htmlFor="prof-first" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>First Name</label>
          <input id="prof-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={50} />

          <label htmlFor="prof-last" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Last Name</label>
          <input id="prof-last" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={50} />

          <label htmlFor="prof-loc" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Location</label>
          <input id="prof-loc" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} />

          <label htmlFor="prof-country" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Country</label>
          <select id="prof-country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
            {COUNTRIES.map(([code, name]) => (
              <option key={code || 'none'} value={code}>{name}</option>
            ))}
          </select>

          <label htmlFor="prof-lang" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Language</label>
          <select id="prof-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l || 'none'} value={l}>{l || '--'}</option>
            ))}
          </select>

          <label htmlFor="prof-clang" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Show Content in Multiple Languages</label>
          <div>
            <select id="prof-clang" value={contentLanguage} onChange={(e) => setContentLanguage(e.target.value)}>
              {CONTENT_LANGUAGES.map((l) => (
                <option key={l || 'none'} value={l}>{l || '--'}</option>
              ))}
            </select>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Filters news and articles
            </div>
          </div>

          <label htmlFor="prof-tz" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Timezone</label>
          <select id="prof-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {TIMEZONES.map((tz) => (
              <option key={tz || 'none'} value={tz}>{tz || '--'}</option>
            ))}
          </select>

          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>OTB Rating</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <select aria-label="OTB Type" value={otbType} onChange={(e) => setOtbType(e.target.value)}>
              {OTB_TYPES.map((t) => (
                <option key={t || 'none'} value={t}>{t || '--'}</option>
              ))}
            </select>
            <input
              type="number"
              aria-label="OTB Rating"
              min={0}
              max={3500}
              value={otbRating}
              onChange={(e) => setOtbRating(e.target.value)}
              style={{ width: 110 }}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>About Me</h3>
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
            {editor && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', padding: '0.4rem', background: 'var(--bg-surface-2)', borderBottom: '1px solid var(--border)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleBold().run()} style={{ padding: '0.25rem 0.5rem', fontWeight: 700 }}>B</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleItalic().run()} style={{ padding: '0.25rem 0.5rem', fontStyle: 'italic' }}>I</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleUnderline().run()} style={{ padding: '0.25rem 0.5rem', textDecoration: 'underline' }}>U</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleStrike().run()} style={{ padding: '0.25rem 0.5rem', textDecoration: 'line-through' }}>S</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleBulletList().run()} style={{ padding: '0.25rem 0.5rem' }}>• List</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().toggleOrderedList().run()} style={{ padding: '0.25rem 0.5rem' }}>1. List</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().undo().run()} style={{ padding: '0.25rem 0.5rem' }}>↺</button>
                <button type="button" className="btn btn-secondary" onClick={() => editor.chain().focus().redo().run()} style={{ padding: '0.25rem 0.5rem' }}>↻</button>
              </div>
            )}
            <div style={{ minHeight: 140, padding: '0.75rem' }}>
              <EditorContent editor={editor} />
            </div>
            <div style={{ padding: '0.35rem 0.75rem', borderTop: '1px solid var(--border)', fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'right' }}>
              Words: {wordCount} · {charCount}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" disabled={!detailsDirty} onClick={handleCancelDetails}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!detailsDirty}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
