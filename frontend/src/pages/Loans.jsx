import { useState } from 'react';
import { api, dateTime, peso } from '../api.js';
import { Alert, Badge, Empty, useApi } from '../components/ui.jsx';

// Mirrors the server's loan-calculator.ts so the customer sees a live preview.
// The server still computes the official figures.
const rateFor = (term) => (term <= 12 ? 8 : term <= 36 ? 10 : 12);
const amortize = (p, rate, n) => {
  const r = rate / 1200;
  return Math.round(((p * r) / (1 - Math.pow(1 + r, -n))) * 100) / 100;
};

export default function Loans() {
  const loans = useApi('/loans', { limit: 20 });
  const accounts = useApi('/accounts', { status: 'ACTIVE', limit: 20 });
  const [form, setForm] = useState({ principal: 50000, termMonths: 12, purpose: '', disbursementAccountId: '' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const p = Number(form.principal) || 0;
  const n = Number(form.termMonths) || 0;
  const rate = rateFor(n);
  const monthly = p >= 5000 && n >= 6 ? amortize(p, rate, n) : 0;
  const acctList = accounts.data?.data || [];

  const apply = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    try {
      await api('/loans', {
        method: 'POST',
        body: {
          principal: p,
          termMonths: n,
          purpose: form.purpose,
          disbursementAccountId: Number(form.disbursementAccountId || acctList[0]?.id),
        },
      });
      setMsg({ success: 'Application submitted. A loan officer will review it.' });
      setForm({ ...form, purpose: '' });
      loans.reload();
    } catch (err) {
      setMsg({ error: err.message });
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (loan) => {
    try {
      await api(`/loans/${loan.id}`, { method: 'DELETE' });
      setMsg({ success: `Loan application #${loan.id} withdrawn.` });
      loans.reload();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  return (
    <>
      <div className="page-head"><h1>Loans</h1></div>
      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert kind="success" onClose={() => setMsg({})}>{msg.success}</Alert>

      <div className="two-col">
        <form className="card stack" onSubmit={apply}>
          <h2>Apply for a loan</h2>
          <label>Amount (PHP 5,000 - 1,000,000)
            <input type="number" min="5000" max="1000000" step="0.01" value={form.principal} onChange={set('principal')} required />
          </label>
          <label>Term: {n} months
            <input type="range" min="6" max="60" step="6" value={form.termMonths} onChange={set('termMonths')} />
          </label>
          <label>Purpose
            <input value={form.purpose} onChange={set('purpose')} required minLength={5} maxLength={255} placeholder="e.g. Home renovation" />
          </label>
          <label>Credit to account
            <select value={form.disbursementAccountId} onChange={set('disbursementAccountId')}>
              {acctList.map((a) => <option key={a.id} value={a.id}>{a.nickname || a.type} · {a.accountNumber}</option>)}
            </select>
          </label>
          <button className="btn primary block" disabled={busy || acctList.length === 0}>{busy ? 'Submitting…' : 'Submit application'}</button>
        </form>

        <aside className="card quote">
          <p className="eyebrow">Estimated monthly payment</p>
          <p className="big-number">{peso(monthly)}</p>
          <dl>
            <dt>Annual interest rate</dt><dd>{rate.toFixed(2)}%</dd>
            <dt>Term</dt><dd>{n} months</dd>
            <dt>Total payable</dt><dd>{peso(monthly * n)}</dd>
            <dt>Total interest</dt><dd>{peso(Math.max(0, monthly * n - p))}</dd>
          </dl>
          <p className="small muted">Final rate is set by the loan officer on approval.</p>
        </aside>
      </div>

      <div className="section-head"><h2>My applications</h2></div>
      <div className="grid cards">
        {(loans.data?.data || []).map((l) => (
          <article key={l.id} className="card">
            <div className="row between"><span className="muted">Loan #{l.id}</span><Badge value={l.status} /></div>
            <h3>{peso(l.principal)}</h3>
            <p className="small">{l.purpose}</p>
            <p className="small muted">
              {l.termMonths} months · {l.interestRate}% · {peso(l.monthlyAmortization)}/mo<br />
              To {l.disbursementAccount?.accountNumber} · Applied {dateTime(l.createdAt)}
            </p>
            {l.decisionNote && <p className="small"><strong>Officer:</strong> {l.decisionNote}</p>}
            {l.status === 'PENDING' && <button className="btn ghost sm danger" onClick={() => withdraw(l)}>Withdraw application</button>}
          </article>
        ))}
      </div>
      {loans.data?.data?.length === 0 && <Empty>No loan applications yet.</Empty>}
    </>
  );
}
