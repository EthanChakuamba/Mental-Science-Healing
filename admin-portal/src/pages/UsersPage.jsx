import { useEffect, useState } from 'react';
import { fetchUsers, fetchUserDetail, setUserTier, apiError } from '../api.js';
import { TierBadge, Modal, Spinner, ErrorNote, EmptyRow, Field } from '../components/ui.jsx';

export default function UsersPage() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [tierEdit, setTierEdit] = useState(null);
  const [editTier, setEditTier] = useState('herb_buyer');
  const [editDays, setEditDays] = useState(30);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const load = (s = search, t = tier) => {
    setError('');
    fetchUsers({ search: s || undefined, tier: t || undefined, limit: 50 })
      .then(setData)
      .catch((e) => setError(apiError(e)));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = async (id) => {
    setError('');
    try {
      setDetail(await fetchUserDetail(id));
    } catch (e) {
      setError(apiError(e));
    }
  };

  const saveTier = async () => {
    setSaving(true);
    setError('');
    try {
      await setUserTier(tierEdit.id, editTier, editDays);
      setNotice(`${tierEdit.email} is now ${editTier.replace('_', ' ')}${editTier === 'free' ? '' : ` for ${editDays} days`}.`);
      setTierEdit(null);
      load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Users</h1>
      <ErrorNote>{error}</ErrorNote>
      {notice && <div className="rounded-lg bg-sage-light/40 border border-sage text-forest px-4 py-3 text-sm">{notice}</div>}

      <div className="flex gap-3 flex-wrap">
        <input
          className="input max-w-xs"
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
        />
        <select className="input max-w-[180px]" value={tier} onChange={(e) => { setTier(e.target.value); load(search, e.target.value); }}>
          <option value="">All tiers</option>
          <option value="free">Free</option>
          <option value="herb_buyer">Herb Buyer</option>
          <option value="premium">Premium</option>
        </select>
        <button className="btn-primary" onClick={() => load()}>Search</button>
      </div>

      {!data ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr>
                <th className="table-th">User</th>
                <th className="table-th">Tier</th>
                <th className="table-th">Expiry</th>
                <th className="table-th">Mode</th>
                <th className="table-th">Joined</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.users.length === 0 && <EmptyRow colSpan={6}>No users match this filter.</EmptyRow>}
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="table-td">
                    <button className="text-forest font-medium hover:underline" onClick={() => openDetail(u.id)}>
                      {u.name}
                    </button>
                    <div className="text-xs text-muted">{u.email}</div>
                  </td>
                  <td className="table-td"><TierBadge tier={u.access_tier} /></td>
                  <td className="table-td text-sm">{u.tier_expiry_date ? new Date(u.tier_expiry_date).toLocaleDateString() : '-'}</td>
                  <td className="table-td text-sm">{u.is_gentle_mode ? <span className="badge bg-terracotta-soft text-terracotta">Gentle</span> : <span className="badge bg-sage-light/50 text-forest">Standard</span>}</td>
                  <td className="table-td text-sm">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="table-td">
                    <button
                      className="btn-ghost !py-1 !min-h-0 text-xs"
                      onClick={() => { setTierEdit(u); setEditTier(u.access_tier === 'free' ? 'herb_buyer' : u.access_tier); setEditDays(30); }}
                    >
                      Change tier
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-3 text-xs text-muted border-t border-sand-deep">
            {data.total} user{data.total === 1 ? '' : 's'} total
          </div>
        </div>
      )}

      {/* Detail modal */}
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.user?.name || 'User'} wide>
        {detail && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <p><span className="text-muted">Email:</span> {detail.user.email}</p>
              <p><span className="text-muted">Phone:</span> {detail.user.phone || '-'}</p>
              <p><span className="text-muted">Age:</span> {detail.user.age ?? '-'}</p>
              <p><span className="text-muted">Height:</span> {detail.user.height_cm ? `${Number(detail.user.height_cm)} cm` : '-'}</p>
              <p><span className="text-muted">Start weight:</span> {detail.user.starting_weight_kg ? `${Number(detail.user.starting_weight_kg)} kg` : '-'}</p>
              <p><span className="text-muted">Current weight:</span> {detail.user.current_weight_kg ? `${Number(detail.user.current_weight_kg)} kg` : '-'}</p>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-2">Health safety flags</h4>
              {detail.healthFlags ? (
                <div className="flex flex-wrap gap-2">
                  {Object.entries(detail.healthFlags)
                    .filter(([k, v]) => k !== 'user_id' && k !== 'medical_notice_ack' && v === true)
                    .map(([k]) => (
                      <span key={k} className="badge bg-terracotta-soft text-terracotta">{k.replace(/_/g, ' ')}</span>
                    ))}
                  {Object.entries(detail.healthFlags).every(([k, v]) => ['user_id', 'medical_notice_ack'].includes(k) || v === false) && (
                    <span className="badge bg-sage-light/50 text-forest">All clear</span>
                  )}
                </div>
              ) : (
                <p className="text-muted text-sm">No triage submitted yet.</p>
              )}
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-2">Recent vitality logs</h4>
              {detail.recentVitality.length === 0 ? (
                <p className="text-muted text-sm">No vitality logs yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead><tr><th className="table-th">Date</th><th className="table-th">Weight</th><th className="table-th">BMI</th><th className="table-th">V</th></tr></thead>
                  <tbody>
                    {detail.recentVitality.map((l) => (
                      <tr key={l.date}>
                        <td className="table-td">{l.date}</td>
                        <td className="table-td">{l.weight_kg ? `${Number(l.weight_kg)} kg` : '-'}</td>
                        <td className="table-td">{l.bmi ?? '-'}</td>
                        <td className="table-td font-semibold">{l.calculated_vitality ?? '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Tier edit modal */}
      <Modal open={Boolean(tierEdit)} onClose={() => setTierEdit(null)} title={`Change tier - ${tierEdit?.email || ''}`}>
        {tierEdit && (
          <div>
            <Field label="Access tier">
              <select className="input" value={editTier} onChange={(e) => setEditTier(e.target.value)}>
                <option value="free">Free Explorer</option>
                <option value="herb_buyer">Herb Buyer Access</option>
                <option value="premium">Inner Circle Mastery</option>
              </select>
            </Field>
            {editTier !== 'free' && (
              <Field label="Days of access (extends from current expiry)">
                <input type="number" className="input" min="1" max="3650" value={editDays} onChange={(e) => setEditDays(Number(e.target.value))} />
              </Field>
            )}
            <button className="btn-primary w-full mt-2" onClick={saveTier} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
