import { useEffect, useState } from 'react';
import { fetchMessages, replyMessage, apiError } from '../api.js';
import { Spinner, ErrorNote, EmptyRow, Modal, TierBadge } from '../components/ui.jsx';

export default function InboxPage() {
  const [status, setStatus] = useState('pending');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [replying, setReplying] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = (s = status) => {
    setError('');
    fetchMessages(s || undefined).then(setData).catch((e) => setError(apiError(e)));
  };

  useEffect(() => {
    load(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const sendReply = async () => {
    if (!replying) return;
    setBusy(true);
    setError('');
    try {
      await replyMessage(replying.id, reply);
      setReplying(null);
      setReply('');
      load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl">Healer Inbox</h1>
        <div className="flex gap-2">
          {['pending', 'answered', ''].map((s) => (
            <button
              key={s || 'all'}
              onClick={() => setStatus(s)}
              className={`badge border ${status === s ? 'bg-forest text-sand border-forest' : 'bg-white text-muted border-sage-light'}`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>
      <ErrorNote>{error}</ErrorNote>

      <div className="card p-0 overflow-hidden">
        {!data ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr>
                  <th className="table-th">From</th>
                  <th className="table-th">Question</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Received</th>
                  <th className="table-th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.messages.length === 0 && <EmptyRow colSpan={5}>Inbox zero - no {status || ''} messages.</EmptyRow>}
                {data.messages.map((m) => (
                  <tr key={m.id}>
                    <td className="table-td">
                      <div className="font-medium text-forest">{m.user_name || 'Unknown'}</div>
                      <div className="text-xs text-muted">{m.user_email}</div>
                      <div className="mt-1"><TierBadge tier={m.user_tier} /></div>
                    </td>
                    <td className="table-td max-w-[320px]">
                      <p className="text-sm">{m.question}</p>
                      {m.reply && (
                        <p className="text-xs text-muted mt-2 border-l-2 border-sage pl-2">
                          <span className="font-semibold">Your reply:</span> {m.reply}
                        </p>
                      )}
                    </td>
                    <td className="table-td">
                      <span className={`badge ${m.status === 'pending' ? 'bg-gold-soft text-gold' : 'bg-sage-light/60 text-forest'}`}>{m.status}</span>
                    </td>
                    <td className="table-td text-sm">{new Date(m.created_at).toLocaleString()}</td>
                    <td className="table-td">
                      <button
                        className="btn-primary !py-1 !min-h-0 text-xs"
                        onClick={() => { setReplying(m); setReply(m.reply || ''); }}
                      >
                        {m.status === 'pending' ? 'Reply' : 'Edit reply'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={Boolean(replying)} onClose={() => setReplying(null)} title={`Reply to ${replying?.user_name || ''}`}>
        {replying && (
          <div>
            <div className="rounded-lg bg-sand p-4 text-sm mb-4">
              <p className="font-semibold text-forest mb-1">Question:</p>
              {replying.question}
            </div>
            <textarea
              className="input min-h-[140px]"
              placeholder="Write your guidance... The user sees this reply in their Healer Q&A screen."
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
            <button className="btn-primary w-full mt-4" onClick={sendReply} disabled={busy || !reply.trim()}>
              {busy ? 'Sending...' : 'Send Reply'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
