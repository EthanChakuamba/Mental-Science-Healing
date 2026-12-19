import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { fetchStats, apiError } from '../api.js';
import { StatCard, Spinner, ErrorNote } from '../components/ui.jsx';

const TIER_COLORS = { free: '#B9CDBB', herb_buyer: '#D4A359', premium: '#1B3B2B' };

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStats().then(setStats).catch((e) => setError(apiError(e)));
  }, []);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!stats) return <Spinner />;

  const pieData = Object.entries(stats.usersByTier).map(([tier, count]) => ({ name: tier, value: count }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl">Dashboard</h1>
        <Link to="/inbox" className="btn-ghost">
          {stats.pendingMessages} pending question{stats.pendingMessages === 1 ? '' : 's'}
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Community" value={stats.totalUsers} sub="registered seekers" tone="forest" />
        <StatCard title="Active Subscriptions" value={stats.activeSubscriptions} sub="Inner Circle members" tone="gold" />
        <StatCard title="Revenue (30 days)" value={`$${stats.revenueLast30Days.toFixed(2)}`} sub="activated payments" tone="sage" />
        <StatCard title="Vouchers Redeemed" value={`${stats.vouchers.redeemed} / ${stats.vouchers.issued}`} sub="package codes used" tone="terracotta" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg mb-4">Tier Distribution</h2>
          {stats.totalUsers === 0 ? (
            <p className="text-muted text-sm py-8 text-center">No users yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={TIER_COLORS[entry.name] || '#B9CDBB'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, name) => [v, name]} />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="flex justify-center gap-4 text-xs text-muted mt-2">
            {pieData.map((entry) => (
              <span key={entry.name} className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full" style={{ background: TIER_COLORS[entry.name] }} />
                {entry.name.replace('_', ' ')} ({entry.value})
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg mb-4">Payments - last 14 days</h2>
          {stats.revenueByDay.length === 0 ? (
            <p className="text-muted text-sm py-8 text-center">No payments in this window yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats.revenueByDay}>
                <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v, name) => (name === 'amount' ? [`$${Number(v).toFixed(2)}`, 'amount'] : [v, name])} />
                <Bar dataKey="amount" fill="#7A9A82" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
