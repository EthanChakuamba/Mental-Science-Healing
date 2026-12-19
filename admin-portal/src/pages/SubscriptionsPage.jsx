import { useEffect, useState } from 'react';
import { fetchStats, fetchSettings, saveSettings, apiError } from '../api.js';
import { Spinner, ErrorNote, EmptyRow, Field, TierBadge, downloadCsv } from '../components/ui.jsx';

const PROVIDER_LABELS = { stripe: 'Stripe', paynow: 'Paynow / EcoCash', google_play: 'Google Play', apple: 'Apple IAP' };

export default function SubscriptionsPage() {
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState([]);
  const [pricing, setPricing] = useState({ monthly: '9.99', annual: '79.99', currency: 'USD', monthlyProductId: 'premium_monthly', annualProductId: 'premium_annual' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchStats().then(setStats).catch((e) => setError(apiError(e)));
    fetchSettings()
      .then((r) => {
        setSettings(r.settings);
        const p = r.settings.find((s) => s.key === 'pricing');
        if (p) setPricing({ ...p.value, monthly: String(p.value.monthly), annual: String(p.value.annual) });
      })
      .catch((e) => setError(apiError(e)));
  }, []);

  const savePricing = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await saveSettings({
        pricing: {
          monthly: Number(pricing.monthly),
          annual: Number(pricing.annual),
          currency: pricing.currency,
          monthlyProductId: pricing.monthlyProductId,
          annualProductId: pricing.annualProductId,
        },
      });
      setNotice('Pricing saved. The app paywall and checkout use these values immediately.');
    } catch (e) {
      setError(apiError(e));
    } finally {
      setSaving(false);
    }
  };

  const exportPaymentsCsv = () => {
    downloadCsv(
      'payments.csv',
      ['Date', 'UserEmail', 'Plan', 'Provider', 'Reference', 'Status', 'Amount', 'Currency'],
      (stats?.payments || []).map((p) => [p.created_at, p.email, p.plan, p.provider, p.provider_reference, p.status, p.amount, p.currency])
    );
  };

  const exportUsersCsv = () => {
    downloadCsv(
      'tier-distribution.csv',
      ['Tier', 'Users'],
      Object.entries(stats?.usersByTier || {}).map(([tier, count]) => [tier, count])
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl">Subscriptions & Revenue</h1>
      <ErrorNote>{error}</ErrorNote>
      {notice && <div className="rounded-lg bg-sage-light/40 border border-sage text-forest px-4 py-3 text-sm">{notice}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card">
          <h2 className="text-lg mb-4">Pricing</h2>
          <Field label="Monthly price (USD)">
            <input type="number" step="0.01" className="input" value={pricing.monthly} onChange={(e) => setPricing({ ...pricing, monthly: e.target.value })} />
          </Field>
          <Field label="Annual price (USD)">
            <input type="number" step="0.01" className="input" value={pricing.annual} onChange={(e) => setPricing({ ...pricing, annual: e.target.value })} />
          </Field>
          <Field label="Currency"><input className="input" value={pricing.currency} onChange={(e) => setPricing({ ...pricing, currency: e.target.value })} /></Field>
          <Field label="Google Play monthly product id"><input className="input font-mono text-xs" value={pricing.monthlyProductId} onChange={(e) => setPricing({ ...pricing, monthlyProductId: e.target.value })} /></Field>
          <Field label="Google Play annual product id"><input className="input font-mono text-xs" value={pricing.annualProductId} onChange={(e) => setPricing({ ...pricing, annualProductId: e.target.value })} /></Field>
          <button className="btn-primary w-full" onClick={savePricing} disabled={saving}>{saving ? 'Saving...' : 'Save Pricing'}</button>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="card p-0 overflow-hidden">
            <div className="p-5 pb-0 flex items-center justify-between">
              <h2 className="text-lg">Recent payments</h2>
              <div className="flex gap-2">
                <button className="btn-ghost" onClick={exportPaymentsCsv} disabled={!stats?.payments?.length}>Export CSV</button>
                <a className="btn-ghost" href="/api/admin/export/payments.csv" download>Full report (server CSV)</a>
              </div>
            </div>
            {!stats ? (
              <Spinner />
            ) : (
              <div className="overflow-x-auto mt-3">
                <table className="w-full min-w-[680px]">
                  <thead>
                    <tr>
                      <th className="table-th">Date</th>
                      <th className="table-th">Plan</th>
                      <th className="table-th">Provider</th>
                      <th className="table-th">Amount</th>
                      <th className="table-th">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats.payments || []).length === 0 && <EmptyRow colSpan={5}>No payments recorded yet.</EmptyRow>}
                    {(stats.payments || []).map((p, i) => (
                      <tr key={i}>
                        <td className="table-td text-sm">{new Date(p.created_at).toLocaleDateString()}</td>
                        <td className="table-td text-sm">{p.plan}</td>
                        <td className="table-td text-sm">{PROVIDER_LABELS[p.provider] || p.provider}</td>
                        <td className="table-td text-sm font-medium">{p.currency} {Number(p.amount).toFixed(2)}</td>
                        <td className="table-td">
                          <span className={`badge ${p.status === 'active' ? 'bg-sage-light/60 text-forest' : p.status === 'pending' ? 'bg-gold-soft text-gold' : 'bg-sand-deep text-muted'}`}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="p-5 pb-0 flex items-center justify-between">
              <h2 className="text-lg">Tier distribution</h2>
              <button className="btn-ghost" onClick={exportUsersCsv} disabled={!stats}>Export CSV</button>
            </div>
            {stats && (
              <div className="p-5 grid grid-cols-3 gap-4">
                <div className="text-center p-4 rounded-xl bg-sand-deep">
                  <p className="text-3xl font-serif text-forest">{stats.usersByTier.free}</p>
                  <p className="text-xs text-muted mt-1">Free Explorers</p>
                </div>
                <div className="text-center p-4 rounded-xl bg-gold-soft">
                  <p className="text-3xl font-serif text-gold">{stats.usersByTier.herb_buyer}</p>
                  <p className="text-xs text-muted mt-1">Herb Buyers</p>
                </div>
                <div className="text-center p-4 rounded-xl bg-forest text-sand">
                  <p className="text-3xl font-serif">{stats.usersByTier.premium}</p>
                  <p className="text-xs text-sage-light mt-1">Inner Circle</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
