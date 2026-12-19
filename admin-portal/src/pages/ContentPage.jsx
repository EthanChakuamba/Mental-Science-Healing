import { useEffect, useState } from 'react';
import {
  fetchAudioAdmin, createAudio, updateAudio, deleteAudio,
  fetchLessonsAdmin, createLesson, updateLesson, deleteLesson,
  fetchQuotesAdmin, createQuote, deleteQuote, apiError,
} from '../api.js';
import { Modal, Spinner, ErrorNote, EmptyRow, Field, TierBadge } from '../components/ui.jsx';

const AUDIO_CATEGORIES = ['morning_alignment', 'emotional_clearing', 'evening_sleep', 'mental_science'];
const CATEGORY_LABELS = {
  morning_alignment: 'Morning Alignment (5m)',
  emotional_clearing: 'Emotional Clearing / Ho\'oponopono',
  evening_sleep: 'Evening Stillness & Sleep',
  mental_science: 'Mental Science Teachings',
};

function AudioModal({ audio, onDone }) {
  const [form, setForm] = useState(
    audio.id
      ? { ...audio, durationSec: audio.duration_sec, requiredTier: audio.required_tier, sortOrder: audio.sort_order, isActive: audio.is_active, audioFile: null, coverFile: null }
      : { title: '', category: 'morning_alignment', durationSec: 300, requiredTier: 'premium', sortOrder: 0, transcript: '', audioUrl: '', isActive: true, audioFile: null, coverFile: null }
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('durationSec', String(form.durationSec));
      fd.append('requiredTier', form.requiredTier);
      fd.append('sortOrder', String(form.sortOrder));
      fd.append('transcript', form.transcript);
      fd.append('isActive', String(form.isActive));
      if (form.audioUrl && !form.audioFile) fd.append('audioUrl', form.audioUrl);
      if (form.audioFile) fd.append('audio', form.audioFile);
      if (form.coverFile) fd.append('cover', form.coverFile);
      if (audio.id) await updateAudio(audio.id, fd);
      else await createAudio(fd);
      onDone(true);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Category">
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {AUDIO_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
        </Field>
        <Field label="Duration (seconds)"><input type="number" className="input" min="10" value={form.durationSec} onChange={(e) => setForm({ ...form, durationSec: e.target.value })} /></Field>
        <Field label="Required tier">
          <select className="input" value={form.requiredTier} onChange={(e) => setForm({ ...form, requiredTier: e.target.value })}>
            <option value="free">free (sample)</option>
            <option value="herb_buyer">herb_buyer</option>
            <option value="premium">premium</option>
          </select>
        </Field>
      </div>
      <Field label={audio.id ? 'Replace MP3 (optional)' : 'MP3 file'}>
        <input type="file" accept="audio/mpeg,audio/mp3,audio/wav" className="input !py-1.5" onChange={(e) => setForm({ ...form, audioFile: e.target.files[0] || null })} />
        {audio.id && <p className="text-xs text-muted mt-1">Current file: {audio.audio_url}</p>}
      </Field>
      {!audio.id && (
        <Field label="...or an existing audio URL">
          <input className="input font-mono text-xs" placeholder="/media/audio/morning-alignment.mp3" value={form.audioUrl} onChange={(e) => setForm({ ...form, audioUrl: e.target.value })} />
        </Field>
      )}
      <Field label="Cover art (optional)"><input type="file" accept="image/jpeg,image/png,image/webp" className="input !py-1.5" onChange={(e) => setForm({ ...form, coverFile: e.target.files[0] || null })} /></Field>
      <Field label="Transcript (shown in the app)"><textarea className="input min-h-[140px] text-sm" value={form.transcript} onChange={(e) => setForm({ ...form, transcript: e.target.value })} /></Field>
      <button className="btn-primary w-full" onClick={save} disabled={busy}>{busy ? 'Uploading...' : audio.id ? 'Save Changes' : 'Upload Audio'}</button>
    </div>
  );
}

function LessonModal({ lesson, onDone }) {
  const [form, setForm] = useState(
    lesson.id
      ? { ...lesson }
      : { title: '', slug: '', summary: '', body: '', required_tier: 'free', sort_order: 0, is_active: true }
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      if (lesson.id) await updateLesson(lesson.id, form);
      else await createLesson(form);
      onDone(true);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <ErrorNote>{error}</ErrorNote>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Slug"><input className="input font-mono text-xs" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></Field>
        <Field label="Required tier">
          <select className="input" value={form.required_tier} onChange={(e) => setForm({ ...form, required_tier: e.target.value })}>
            <option value="free">free</option>
            <option value="herb_buyer">herb_buyer</option>
            <option value="premium">premium</option>
          </select>
        </Field>
        <Field label="Sort order"><input type="number" className="input" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></Field>
      </div>
      <Field label="Summary (shown when locked)"><textarea className="input min-h-[60px]" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
      <Field label="Body"><textarea className="input min-h-[200px]" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
      <button className="btn-primary w-full" onClick={save} disabled={busy}>{busy ? 'Saving...' : lesson.id ? 'Save Changes' : 'Create Lesson'}</button>
    </div>
  );
}

export default function ContentPage() {
  const [tab, setTab] = useState('audio');
  const [audio, setAudio] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [quotes, setQuotes] = useState(null);
  const [error, setError] = useState('');
  const [audioModal, setAudioModal] = useState(null);
  const [lessonModal, setLessonModal] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ quoteText: '', authorOrTheme: 'Mucusless Path' });

  const loadAll = () => {
    setError('');
    Promise.all([
      fetchAudioAdmin().then((r) => setAudio(r.audio)).catch((e) => setError(apiError(e))),
      fetchLessonsAdmin().then((r) => setLessons(r.lessons)).catch(() => {}),
      fetchQuotesAdmin().then((r) => setQuotes(r.quotes)).catch(() => {}),
    ]);
  };

  useEffect(loadAll, []);

  const addQuote = async () => {
    try {
      await createQuote(quoteForm);
      setQuoteForm({ quoteText: '', authorOrTheme: 'Mucusless Path' });
      const r = await fetchQuotesAdmin();
      setQuotes(r.quotes);
    } catch (e) {
      setError(apiError(e));
    }
  };

  const removeQuote = async (id) => {
    try {
      await deleteQuote(id);
      setQuotes((q) => q.filter((x) => x.id !== id));
    } catch (e) {
      setError(apiError(e));
    }
  };

  const removeAudio = async (id) => {
    try {
      await deleteAudio(id);
      setAudio((a) => a.filter((x) => x.id !== id));
    } catch (e) {
      setError(apiError(e));
    }
  };

  const removeLesson = async (id) => {
    try {
      await deleteLesson(id);
      setLessons((l) => l.filter((x) => x.id !== id));
    } catch (e) {
      setError(apiError(e));
    }
  };

  const tabs = [
    { key: 'audio', label: 'Audio Studio' },
    { key: 'lessons', label: 'Written Lessons' },
    { key: 'quotes', label: 'Daily Quotes' },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl">Audio & Lesson CMS</h1>
      <ErrorNote>{error}</ErrorNote>

      <div className="flex gap-2 border-b border-sand-deep">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium -mb-px border-b-2 ${tab === t.key ? 'border-forest text-forest' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'audio' && (
        <div className="card p-0 overflow-hidden">
          <div className="p-5 pb-3 flex items-center justify-between">
            <h2 className="text-lg">Meditative audio tracks</h2>
            <button className="btn-primary" onClick={() => setAudioModal({})}>Upload MP3</button>
          </div>
          {!audio ? (
            <Spinner />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr>
                    <th className="table-th">Title</th>
                    <th className="table-th">Category</th>
                    <th className="table-th">Duration</th>
                    <th className="table-th">Tier</th>
                    <th className="table-th">File</th>
                    <th className="table-th">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {audio.length === 0 && <EmptyRow colSpan={6}>No audio uploaded yet.</EmptyRow>}
                  {audio.map((a) => (
                    <tr key={a.id} className={a.is_active ? '' : 'opacity-50'}>
                      <td className="table-td font-medium text-forest">{a.title}</td>
                      <td className="table-td text-sm">{CATEGORY_LABELS[a.category] || a.category}</td>
                      <td className="table-td text-sm">{Math.round(a.duration_sec / 60)}m {a.duration_sec % 60}s</td>
                      <td className="table-td"><TierBadge tier={a.required_tier} /></td>
                      <td className="table-td font-mono text-xs">{a.audio_url}</td>
                      <td className="table-td">
                        <div className="flex gap-2">
                          <button className="btn-ghost !py-1 !min-h-0 text-xs" onClick={() => setAudioModal(a)}>Edit</button>
                          <button className="btn-danger !py-1 !min-h-0 text-xs" onClick={() => removeAudio(a.id)}>Deactivate</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'lessons' && (
        <div className="card p-0 overflow-hidden">
          <div className="p-5 pb-3 flex items-center justify-between">
            <h2 className="text-lg">Written lessons</h2>
            <button className="btn-primary" onClick={() => setLessonModal({})}>New Lesson</button>
          </div>
          {!lessons ? (
            <Spinner />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr>
                    <th className="table-th">Title</th>
                    <th className="table-th">Slug</th>
                    <th className="table-th">Tier</th>
                    <th className="table-th">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.length === 0 && <EmptyRow colSpan={4}>No lessons yet.</EmptyRow>}
                  {lessons.map((l) => (
                    <tr key={l.id} className={l.is_active ? '' : 'opacity-50'}>
                      <td className="table-td font-medium text-forest">{l.title}</td>
                      <td className="table-td font-mono text-xs">{l.slug}</td>
                      <td className="table-td"><TierBadge tier={l.required_tier} /></td>
                      <td className="table-td">
                        <div className="flex gap-2">
                          <button className="btn-ghost !py-1 !min-h-0 text-xs" onClick={() => setLessonModal(l)}>Edit</button>
                          <button className="btn-danger !py-1 !min-h-0 text-xs" onClick={() => removeLesson(l.id)}>Deactivate</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'quotes' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="card">
            <h2 className="text-lg mb-4">Add a daily quote</h2>
            <Field label="Quote text"><textarea className="input min-h-[80px]" value={quoteForm.quoteText} onChange={(e) => setQuoteForm({ ...quoteForm, quoteText: e.target.value })} /></Field>
            <Field label="Author or theme"><input className="input" value={quoteForm.authorOrTheme} onChange={(e) => setQuoteForm({ ...quoteForm, authorOrTheme: e.target.value })} /></Field>
            <button className="btn-primary w-full" onClick={addQuote}>Add Quote</button>
            <p className="text-xs text-muted mt-3">Quotes without a display date rotate daily in the app. The free tier shows this card with one-tap share.</p>
          </div>
          <div className="lg:col-span-2 card p-0 overflow-hidden">
            <div className="p-5 pb-0"><h2 className="text-lg">Quote pool ({quotes?.length ?? 0})</h2></div>
            {!quotes ? (
              <Spinner />
            ) : (
              <div className="overflow-x-auto mt-3">
                <table className="w-full min-w-[560px]">
                  <thead><tr><th className="table-th">Quote</th><th className="table-th">Theme</th><th className="table-th">Actions</th></tr></thead>
                  <tbody>
                    {quotes.length === 0 && <EmptyRow colSpan={3}>No quotes yet.</EmptyRow>}
                    {quotes.map((q) => (
                      <tr key={q.id}>
                        <td className="table-td text-sm">"{q.quote_text}"</td>
                        <td className="table-td text-sm text-muted">{q.author_or_theme}</td>
                        <td className="table-td"><button className="btn-danger !py-1 !min-h-0 text-xs" onClick={() => removeQuote(q.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={Boolean(audioModal)} onClose={() => setAudioModal(null)} title={audioModal?.id ? `Edit ${audioModal.title}` : 'Upload Audio'} wide>
        {audioModal && <AudioModal audio={audioModal} onDone={() => { setAudioModal(null); loadAll(); }} />}
      </Modal>
      <Modal open={Boolean(lessonModal)} onClose={() => setLessonModal(null)} title={lessonModal?.id ? `Edit ${lessonModal.title}` : 'New Lesson'} wide>
        {lessonModal && <LessonModal lesson={lessonModal} onDone={() => { setLessonModal(null); loadAll(); }} />}
      </Modal>
    </div>
  );
}
