import { useEffect, useState } from 'react';
import { generateVouchers, fetchVouchers, fetchHerbsAdmin, apiError } from '../api.js';
import { Spinner, ErrorNote, EmptyRow, Field, downloadCsv } from '../components/ui.jsx';

export default function VouchersPage() {
  const [herbs, setHerbs] = useState([]);
  const [list, setList] = useState(null);
  const [batchFilter, setBatchFilter] = useState('');
  const [redeemedFilter, setRedeemedFilter] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState([]);

  const [form, setForm] = useState({ count: 10, herbId: '', unlockDays: 30, batchLabel: 'LAUNCH-2026' });

  const load = () => {
    fetchVouchers({ batch: batchFilter || undefined, redeemed: redeemedFilter || undefined, limit: 100 })
      .then(setList)
      .catch((e) => setError(apiError(e)));
  };

  useEffect(() => {
    fetchHerbsAdmin().then((r) => setHerbs(r.herbs)).catch(() => {});
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchFilter, redeemedFilter]);

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await generateVouchers({
        count: Number(form.count),
        herbId: form.herbId || undefined,
        unlockDays: Number(form.unlockDays),
        batchLabel: form.batchLabel,
      });
      setFresh(res.vouchers);
      load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!list) return;
    downloadCsv(
      'vouchers.csv',
      ['Code', 'Batch', 'UnlockDays', 'Redeemed', 'RedeemedAt', 'Herb', 'RedeemedBy'],
      list.vouchers.map((v) => [v.code, v.batch_label, v.unlock_days, v.is_redeemed ? 'yes' : 'no', v.redeemed_at || '', v.herb_name || '', v.redeemed_by_email || ''])
    );
  };

  const downloadPngs = () => {
    for (const v of fresh) {
      const a = document.createElement('a');
      a.href = v.qrPngDataUrl;
      a.download = `${v.code}.png`;
      a.click();
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">QR & Voucher Generator</h1>
      <ErrorNote>{error}</ErrorNote>

      <div className="card">
        <h2 className="text-lg mb-4">Generate new codes</h2>
        <div className="grid sm:grid-cols-4 gap-4">
          <Field label="How many (1-500)">
            <input type="number" className="input" min="1" max="500" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
          </Field>
          <Field label="Herb (optional)">
            <select className="input" value={form.herbId} onChange={(e) => setForm({ ...form, herbId: e.target.value })}>
              <option value="">No specific herb</option>
              {herbs.map((h) => (
                <option key={h.id} value={h.id}>{h.common_name}</option>
              ))}
            </select>
          </Field>
          <Field label="Unlock days">
            <input type="number" className="input" min="1" max="3650" value={form.unlockDays} onChange={(e) => setForm({ ...form, unlockDays: e.target.value })} />
          </Field>
          <Field label="Batch label">
            <input className="input" value={form.batchLabel} onChange={(e) => setForm({ ...form, batchLabel: e.target.value })} />
          </Field>
        </div>
        <button className="btn-primary" onClick={generate} disabled={busy}>
          {busy ? 'Generating...' : 'Generate QR Codes'}
        </button>
      </div>

      {fresh.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h2 className="text-lg">{fresh.length} fresh code{fresh.length === 1 ? '' : 's'} - print for packaging</h2>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => window.print()}>Print Sheet</button>
              <button className="btn-ghost" onClick={downloadPngs}>Download PNGs</button>
              <button
                className="btn-ghost"
                onClick={() => downloadCsv('fresh-voucher-codes.csv', ['Code', 'Batch', 'UnlockDays'], fresh.map((v) => [v.code, v.batch_label, v.unlock_days]))}
              >
                Export CSV
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 qr-grid">
            {fresh.map((v) => (
              <div key={v.id} className="border border-sand-deep rounded-xl p-3 text-center qr-item">
                <img src={v.qrPngDataUrl} alt={`QR for ${v.code}`} className="w-full rounded-lg" />
                <p className="mt-2 font-mono text-xs font-semibold text-forest break-all">{v.code}</p>
                <p className="text-[10px] text-muted mt-1">{v.unlock_days} days</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <div className="p-5 pb-0 flex gap-3 flex-wrap items-center">
          <h2 className="text-lg">Issued vouchers</h2>
          <input className="input max-w-[180px]" placeholder="Batch label..." value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} />
          <select className="input max-w-[150px]" value={redeemedFilter} onChange={(e) => setRedeemedFilter(e.target.value)}>
            <option value="">All</option>
            <option value="false">Unredeemed</option>
            <option value="true">Redeemed</option>
          </select>
          <button className="btn-ghost ml-auto" onClick={exportCsv} disabled={!list?.vouchers?.length}>Export CSV</button>
        </div>
        {!list ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr>
                  <th className="table-th">Code</th>
                  <th className="table-th">Batch</th>
                  <th className="table-th">Herb</th>
                  <th className="table-th">Days</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Redeemed</th>
                </tr>
              </thead>
              <tbody>
                {list.vouchers.length === 0 && <EmptyRow colSpan={6}>No vouchers match this filter.</EmptyRow>}
                {list.vouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="table-td font-mono font-semibold text-forest">{v.code}</td>
                    <td className="table-td text-sm">{v.batch_label}</td>
                    <td className="table-td text-sm">{v.herb_name || '-'}</td>
                    <td className="table-td text-sm">{v.unlock_days}</td>
                    <td className="table-td">
                      {v.is_redeemed
                        ? <span className="badge bg-sage-light/60 text-forest">Redeemed</span>
                        : <span className="badge bg-gold-soft text-gold">Active</span>}
                    </td>
                    <td className="table-td text-sm">
                      {v.redeemed_at ? (
                        <>
                          {new Date(v.redeemed_at).toLocaleDateString()}
                          {v.redeemed_by_email && <div className="text-xs text-muted">{v.redeemed_by_email}</div>}
                        </>
                      ) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
