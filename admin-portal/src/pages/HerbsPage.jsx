import { useEffect, useState } from 'react';
import { fetchHerbsAdmin, createHerb, updateHerb, deleteHerb, apiError } from '../api.js';
import { Modal, Spinner, ErrorNote, EmptyRow, Field } from '../components/ui.jsx';

const CATEGORIES = ['morning_tea', 'evening_herb', 'salad_green', 'nutritional', 'purgative', 'general'];
const TAGS = ['avoid_if_pregnant', 'avoid_if_hypertension', 'avoid_if_diabetes', 'avoid_if_kidney_liver', 'avoid_if_medicated'];
const TIERS = ['free', 'herb_buyer', 'premium'];

function emptyHerb() {
  return {
    lookup_code: 'HERB-XXX-000', common_name: '', botanical_name: '', category: 'morning_tea',
    description: '', benefits: '', prep_instructions: '', dosage: '',
    contraindication_tags: [], is_purgative: false, required_tier: 'herb_buyer', is_active: true,
  };
}

function HerbForm({ herb, onDone }) {
  const [form, setForm] = useState(herb);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const toggleTag = (tag) => {
    setForm((f) => ({
      ...f,
      contraindication_tags: f.contraindication_tags.includes(tag)
        ? f.contraindication_tags.filter((t) => t !== tag)
        : [...f.contraindication_tags, tag],
    }));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      if (herb.id) await updateHerb(herb.id, form);
      else await createHerb(form);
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
        <Field label="Lookup code (QR signage)"><input className="input font-mono" value={form.lookup_code} onChange={(e) => setForm({ ...form, lookup_code: e.target.value.toUpperCase() })} /></Field>
        <Field label="Category">
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </select>
        </Field>
        <Field label="Common name"><input className="input" value={form.common_name} onChange={(e) => setForm({ ...form, common_name: e.target.value })} /></Field>
        <Field label="Botanical name"><input className="input" value={form.botanical_name} onChange={(e) => setForm({ ...form, botanical_name: e.target.value })} /></Field>
      </div>
      <Field label="Description"><textarea className="input min-h-[70px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      <Field label="Benefits"><textarea className="input min-h-[70px]" value={form.benefits} onChange={(e) => setForm({ ...form, benefits: e.target.value })} /></Field>
      <Field label="Preparation instructions (one step per line)"><textarea className="input min-h-[110px] font-mono text-xs" value={form.prep_instructions} onChange={(e) => setForm({ ...form, prep_instructions: e.target.value })} /></Field>
      <Field label="Dosage & safety notes"><textarea className="input min-h-[70px]" value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} /></Field>
      <div className="mb-4">
        <label className="label">Contraindication tags (hard blocks for flagged users)</label>
        <div className="flex flex-wrap gap-2">
          {TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`badge border ${form.contraindication_tags.includes(tag) ? 'bg-terracotta text-white border-terracotta' : 'bg-white text-muted border-sage-light'}`}
            >
              {tag.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Required tier">
          <select className="input" value={form.required_tier} onChange={(e) => setForm({ ...form, required_tier: e.target.value })}>
            {TIERS.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
          </select>
        </Field>
        <Field label="Purgative (hidden in Gentle Mode)">
          <select className="input" value={form.is_purgative ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, is_purgative: e.target.value === 'yes' })}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </select>
        </Field>
        <Field label="Active">
          <select className="input" value={form.is_active ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, is_active: e.target.value === 'yes' })}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </Field>
      </div>
      <button className="btn-primary w-full mt-2" onClick={save} disabled={busy}>
        {busy ? 'Saving...' : herb.id ? 'Save Changes' : 'Create Herb'}
      </button>
    </div>
  );
}

export default function HerbsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = () => {
    fetchHerbsAdmin().then(setData).catch((e) => setError(apiError(e)));
  };

  useEffect(load, []);

  const remove = async () => {
    try {
      await deleteHerb(confirmDelete.id, false);
      setConfirmDelete(null);
      load();
    } catch (e) {
      setError(apiError(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl">Herbs & Safety Manager</h1>
        <button className="btn-primary" onClick={() => setEditing(emptyHerb())}>Add Herb</button>
      </div>
      <ErrorNote>{error}</ErrorNote>

      {!data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[780px]">
            <thead>
              <tr>
                <th className="table-th">Herb</th>
                <th className="table-th">Code</th>
                <th className="table-th">Category</th>
                <th className="table-th">Tier</th>
                <th className="table-th">Safety Tags</th>
                <th className="table-th">Status</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.herbs.length === 0 && <EmptyRow colSpan={7}>No herbs yet - add your first profile.</EmptyRow>}
              {data.herbs.map((h) => (
                <tr key={h.id} className={h.is_active ? '' : 'opacity-50'}>
                  <td className="table-td">
                    <div className="font-medium text-forest">{h.common_name}</div>
                    <div className="text-xs italic text-muted">{h.botanical_name}</div>
                  </td>
                  <td className="table-td font-mono text-xs">{h.lookup_code}</td>
                  <td className="table-td text-sm">{h.category.replace(/_/g, ' ')}</td>
                  <td className="table-td text-sm">{h.required_tier.replace('_', ' ')}</td>
                  <td className="table-td">
                    <div className="flex flex-wrap gap-1">
                      {(h.contraindication_tags || []).length === 0
                        ? <span className="text-xs text-muted">none</span>
                        : h.contraindication_tags.map((t) => (
                            <span key={t} className="badge bg-terracotta-soft text-terracotta text-[10px]">{t.replace('avoid_if_', 'no ')}</span>
                          ))}
                    </div>
                  </td>
                  <td className="table-td">
                    {h.is_active
                      ? <span className="badge bg-sage-light/60 text-forest">Active</span>
                      : <span className="badge bg-sand-deep text-muted">Hidden</span>}
                    {h.is_purgative && <div className="mt-1"><span className="badge bg-terracotta text-white text-[10px]">purgative</span></div>}
                  </td>
                  <td className="table-td">
                    <div className="flex gap-2">
                      <button className="btn-ghost !py-1 !min-h-0 text-xs" onClick={() => setEditing(h)}>Edit</button>
                      <button className="btn-danger !py-1 !min-h-0 text-xs" onClick={() => setConfirmDelete(h)}>Hide</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? `Edit ${editing.common_name}` : 'Add Herb'} wide>
        {editing && <HerbForm herb={editing} onDone={() => { setEditing(null); load(); }} />}
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Hide this herb?">
        <p className="text-sm text-ink mb-4">
          <strong>{confirmDelete?.common_name}</strong> will be hidden from the dispensary but its vouchers and history stay intact. You can re-activate it later by editing it.
        </p>
        <div className="flex gap-3">
          <button className="btn-ghost flex-1" onClick={() => setConfirmDelete(null)}>Cancel</button>
          <button className="btn-danger flex-1" onClick={remove}>Hide Herb</button>
        </div>
      </Modal>
    </div>
  );
}
