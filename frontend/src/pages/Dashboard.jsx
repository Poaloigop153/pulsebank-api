import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, dateTime, peso } from '../api.js';
import { useAuth } from '../App.jsx';
import { Alert, Badge, Empty, useApi } from '../components/ui.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const accounts = useApi('/accounts', { limit: 20 });
  const recent = useApi('/transactions', { limit: 5 });
  const [opening, setOpening] = useState(false);
  const [form, setForm] = useState({ type: 'SAVINGS', nickname: '' });
  const [msg, setMsg] = useState({});

  const list = accounts.data?.data || [];
  const total = list.filter((a) => a.status !== 'CLOSED').reduce((s, a) => s + a.balance, 0);

  const open = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api('/accounts', { method: 'POST', body: { type: form.type, ...(form.nickname ? { nickname: form.nickname } : {}) } });
      setMsg({ success: `Account ${data.accountNumber} opened.` });
      setOpening(false);
      setForm({ type: 'SAVINGS', nickname: '' });
      accounts.reload();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  const close = async (a) => {
    try {
      await api(`/accounts/${a.id}`, { method: 'DELETE' });
      setMsg({ success: `Account ${a.accountNumber} closed.` });
      accounts.reload();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Good day,</p>
          <h1>{user.fullName.split(' ')[0]}</h1>
        </div>
        <div className="total">
          <span>Total balance</span>
          <strong>{peso(total)}</strong>
        </div>
      </div>

      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert kind="success" onClose={() => setMsg({})}>{msg.success}</Alert>

      <div className="section-head">
        <h2>My accounts</h2>
        <button className="btn primary sm" onClick={() => setOpening((o) => !o)}>{opening ? 'Cancel' : '+ Open account'}</button>
      </div>

      {opening && (
        <form className="card row gap wrap end" onSubmit={open}>
          <label>Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>SAVINGS</option><option>CHECKING</option>
            </select>
          </label>
          <label className="grow">Nickname (optional)
            <input value={form.nickname} maxLength={50} onChange={(e) => setForm({ ...form, nickname: e.target.value })} placeholder="e.g. Emergency Fund" />
          </label>
          <button className="btn primary">Open</button>
        </form>
      )}

      {accounts.error && <Alert>{accounts.error.message}</Alert>}
      <div className="grid cards">
        {list.map((a) => (
          <article key={a.id} className={`card account ${a.status.toLowerCase()}`}>
            <div className="row between">
              <span className="muted">{a.type}</span>
              <Badge value={a.status} />
            </div>
            <h3>{a.nickname || (a.type === 'SAVINGS' ? 'Savings' : 'Checking')}</h3>
            <p className="acct-no">{a.accountNumber.replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3')}</p>
            <p className="balance">{peso(a.balance)}</p>
            {a.statusReason && a.status !== 'ACTIVE' && <p className="small muted">{a.statusReason}</p>}
            {a.status === 'ACTIVE' && (
              <div className="row gap">
                <Link className="btn ghost sm" to={`/move?account=${a.id}`}>Move money</Link>
                <Link className="btn ghost sm" to={`/transactions?accountId=${a.id}`}>History</Link>
                {a.balance === 0 && <button className="btn ghost sm danger" onClick={() => close(a)}>Close</button>}
              </div>
            )}
          </article>
        ))}
      </div>
      {!accounts.loading && list.length === 0 && <Empty>You have no accounts yet. Open one to get started.</Empty>}

      <div className="section-head">
        <h2>Recent activity</h2>
        <Link to="/transactions">View all</Link>
      </div>
      <div className="card flush">
        {(recent.data?.data || []).map((t) => (
          <div key={t.id} className="activity">
            <div>
              <strong>{t.description || t.type}</strong>
              <span className="small muted">{t.referenceNo} · {dateTime(t.createdAt)}</span>
            </div>
            <div className="right">
              <span className={list.some((a) => a.id === t.destinationAccountId) ? 'pos' : 'neg'}>
                {list.some((a) => a.id === t.destinationAccountId) ? '+' : '−'}{peso(t.amount)}
              </span>
              <Badge value={t.status} />
            </div>
          </div>
        ))}
        {recent.data?.data?.length === 0 && <Empty>No transactions yet.</Empty>}
      </div>
    </>
  );
}
