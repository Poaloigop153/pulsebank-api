import { useState } from 'react';
import { api, dateTime, peso } from '../../api.js';
import { useAuth } from '../../App.jsx';
import { Alert, Badge, Empty, NoteForm, Pager, useApi } from '../../components/ui.jsx';

export default function FraudAlerts() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ status: 'OPEN', page: 1, limit: 10 });
  const stats = useApi('/fraud-alerts/stats');
  const alerts = useApi('/fraud-alerts', filters);
  const [reviewing, setReviewing] = useState(null); // { alert, decision }
  const [msg, setMsg] = useState({});
  const s = stats.data;

  const refresh = () => {
    stats.reload();
    alerts.reload();
  };

  const remove = async (a) => {
    try {
      await api(`/fraud-alerts/${a.id}`, { method: 'DELETE' });
      setMsg({ success: `Alert #${a.id} deleted.` });
      refresh();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  return (
    <>
      <div className="page-head"><h1>Fraud monitor</h1></div>

      <div className="grid stats">
        <div className="card stat warn"><span>Open alerts</span><strong>{s?.byStatus.OPEN ?? '–'}</strong></div>
        <div className="card stat"><span>Held transactions</span><strong>{s?.transactionsOnHold ?? '–'}</strong></div>
        <div className="card stat"><span>Amount on hold</span><strong>{s ? peso(s.amountOnHold) : '–'}</strong></div>
        <div className="card stat ok"><span>Cleared</span><strong>{s?.byStatus.CLEARED ?? '–'}</strong></div>
        <div className="card stat bad"><span>Confirmed fraud</span><strong>{s?.byStatus.CONFIRMED ?? '–'}</strong></div>
      </div>

      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert kind="success" onClose={() => setMsg({})}>{msg.success}</Alert>

      <div className="section-head">
        <h2>Alerts</h2>
        <div className="seg">
          {['OPEN', 'CLEARED', 'CONFIRMED', ''].map((st) => (
            <button key={st || 'all'} className={filters.status === st ? 'on' : ''} onClick={() => setFilters({ ...filters, status: st, page: 1 })}>
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="stack">
        {(alerts.data?.data || []).map((a) => (
          <article key={a.id} className={`card alert-card risk-${a.riskScore >= 80 ? 'high' : a.riskScore >= 50 ? 'mid' : 'low'}`}>
            <div className="row between wrap gap">
              <div>
                <div className="row gap">
                  <strong>Alert #{a.id}</strong>
                  <Badge value={a.status} />
                  <code>{a.ruleCode}</code>
                </div>
                <p className="small muted">{dateTime(a.createdAt)} · Transaction {a.transaction.referenceNo}</p>
              </div>
              <div className="risk">
                <span>Risk</span>
                <strong>{a.riskScore}</strong>
              </div>
            </div>
            <div className="alert-body">
              <div>
                <p className="big-amount">{peso(a.transaction.amount)}</p>
                <p className="small">
                  {a.transaction.type} · {a.transaction.sourceAccount?.accountNumber || '—'} → {a.transaction.destinationAccount?.accountNumber || 'cash'}
                </p>
                <p className="small muted">{a.transaction.description}</p>
              </div>
              <p className="reason">{a.reason}</p>
            </div>
            {a.status === 'OPEN' ? (
              reviewing?.alert.id === a.id ? (
                <NoteForm
                  label={reviewing.decision === 'CLEARED' ? 'Why is this legitimate?' : 'Why is this fraud?'}
                  placeholder={reviewing.decision === 'CLEARED' ? 'Customer confirmed via phone call' : 'Account takeover confirmed'}
                  confirmText={reviewing.decision === 'CLEARED' ? 'Clear and release funds' : 'Confirm fraud and freeze account'}
                  tone={reviewing.decision === 'CLEARED' ? 'primary' : 'danger'}
                  onCancel={() => setReviewing(null)}
                  onSubmit={async (note) => {
                    const { data } = await api(`/fraud-alerts/${a.id}/review`, { method: 'PATCH', body: { decision: reviewing.decision, note } });
                    setMsg({ success: `Alert #${a.id} ${data.status}. Transaction is now ${data.transaction.status}.` });
                    setReviewing(null);
                    refresh();
                  }}
                />
              ) : (
                <div className="row gap">
                  <button className="btn primary sm" onClick={() => setReviewing({ alert: a, decision: 'CLEARED' })}>Legitimate · release</button>
                  <button className="btn danger sm" onClick={() => setReviewing({ alert: a, decision: 'CONFIRMED' })}>Fraud · block</button>
                </div>
              )
            ) : (
              <div className="row between wrap gap">
                <p className="small muted">
                  Reviewed by {a.reviewedBy?.fullName || '—'} on {a.reviewedAt ? dateTime(a.reviewedAt) : '—'}: “{a.reviewNote}”
                </p>
                {user.role === 'ADMIN' && <button className="btn ghost sm danger" onClick={() => remove(a)}>Delete</button>}
              </div>
            )}
          </article>
        ))}
      </div>
      {alerts.data?.data?.length === 0 && <Empty>No alerts here. All quiet.</Empty>}
      <Pager meta={alerts.data?.meta} onPage={(page) => setFilters({ ...filters, page })} />
    </>
  );
}
