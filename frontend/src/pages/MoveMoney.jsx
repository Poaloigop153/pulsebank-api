import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, peso } from '../api.js';
import { Alert, Badge, useApi } from '../components/ui.jsx';

const KINDS = {
  transfer: { label: 'Transfer', path: '/transactions/transfer', verb: 'Send money' },
  deposit: { label: 'Deposit', path: '/transactions/deposit', verb: 'Deposit' },
  withdraw: { label: 'Withdraw', path: '/transactions/withdraw', verb: 'Withdraw' },
};

export default function MoveMoney() {
  const [params] = useSearchParams();
  const accounts = useApi('/accounts', { status: 'ACTIVE', limit: 20 });
  const active = accounts.data?.data || [];
  const [kind, setKind] = useState('transfer');
  const [form, setForm] = useState({ accountId: params.get('account') || '', destination: '', amount: '', description: '' });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!form.accountId && active.length) setForm((f) => ({ ...f, accountId: String(active[0].id) }));
  }, [active, form.accountId]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const selected = active.find((a) => String(a.id) === String(form.accountId));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    const amount = Number(form.amount);
    const body =
      kind === 'transfer'
        ? { sourceAccountId: Number(form.accountId), destinationAccountNumber: form.destination.replace(/\s/g, ''), amount }
        : { accountId: Number(form.accountId), amount };
    if (form.description) body.description = form.description;
    try {
      const { status, data } = await api(KINDS[kind].path, { method: 'POST', body });
      setResult({ status, tx: data });
      setForm((f) => ({ ...f, amount: '', description: '', destination: kind === 'transfer' ? '' : f.destination }));
      accounts.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head"><h1>Move money</h1></div>
      <div className="two-col">
        <section className="card">
          <div className="tabs">
            {Object.entries(KINDS).map(([k, v]) => (
              <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setResult(null); setError(null); }}>{v.label}</button>
            ))}
          </div>
          <form className="stack" onSubmit={submit}>
            <label>
              {kind === 'deposit' ? 'To account' : 'From account'}
              <select value={form.accountId} onChange={set('accountId')} required>
                {active.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nickname || a.type} · {a.accountNumber} · {peso(a.balance)}
                  </option>
                ))}
              </select>
            </label>
            {kind === 'transfer' && (
              <label>
                Recipient account number
                <input value={form.destination} onChange={set('destination')} placeholder="12-digit account number" required pattern="[\d\s]{12,14}" />
              </label>
            )}
            <label>
              Amount (PHP)
              <input type="number" min="1" max="1000000" step="0.01" value={form.amount} onChange={set('amount')} required />
            </label>
            <label>
              Note (optional)
              <input value={form.description} onChange={set('description')} maxLength={255} />
            </label>
            <Alert>{error}</Alert>
            <button className="btn primary block" disabled={busy || !selected}>{busy ? 'Processing…' : KINDS[kind].verb}</button>
          </form>
        </section>

        <aside>
          {result && result.status === 202 && (
            <div className="card hold">
              <h3>Held for security review</h3>
              <p>
                Your {result.tx.type.toLowerCase()} of <strong>{peso(result.tx.amount)}</strong> looks unusual, so no money has moved yet.
                A fraud officer will verify it shortly.
              </p>
              <p className="small"><strong>Why:</strong> {result.tx.fraudAlert?.reason}</p>
              <p className="small muted">Reference {result.tx.referenceNo} · Risk score {result.tx.fraudAlert?.riskScore}/100</p>
            </div>
          )}
          {result && result.status === 201 && (
            <div className="card done">
              <h3>Done</h3>
              <p><strong>{peso(result.tx.amount)}</strong> {result.tx.type.toLowerCase()} completed.</p>
              <p className="small muted">Reference {result.tx.referenceNo} <Badge value={result.tx.status} /></p>
            </div>
          )}
          <div className="card info">
            <h3>How fraud screening works</h3>
            <ul className="small">
              <li>Withdrawals and transfers of PHP 50,000 or more are held for review.</li>
              <li>More than 3 outgoing transactions within 10 minutes are held.</li>
              <li>Transfers above PHP 10,000 to accounts opened in the last 24 hours are held.</li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
