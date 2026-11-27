import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, dateTime, isStaff, peso } from '../api.js';
import { useAuth } from '../App.jsx';
import { Alert, Badge, Empty, NoteForm, Pager, useApi } from '../components/ui.jsx';

export default function Transactions() {
  const { user } = useAuth();
  const staff = isStaff(user);
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ accountId: params.get('accountId') || '', type: '', status: '', page: 1, limit: 15 });
  const txs = useApi('/transactions', filters);
  const accounts = useApi('/accounts', { limit: 50 });
  const [reversing, setReversing] = useState(null);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value, page: 1 });
  const mine = new Set(staff ? [] : (accounts.data?.data || []).map((a) => a.id));

  return (
    <>
      <div className="page-head"><h1>{staff ? 'All transactions' : 'Transaction history'}</h1></div>
      <div className="card row gap wrap end filters">
        {!staff && (
          <label>Account
            <select value={filters.accountId} onChange={set('accountId')}>
              <option value="">All my accounts</option>
              {(accounts.data?.data || []).map((a) => <option key={a.id} value={a.id}>{a.nickname || a.type} · {a.accountNumber}</option>)}
            </select>
          </label>
        )}
        {staff && (
          <label>Account id<input type="number" min="1" value={filters.accountId} onChange={set('accountId')} placeholder="any" /></label>
        )}
        <label>Type
          <select value={filters.type} onChange={set('type')}>
            <option value="">Any</option>
            {['DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'LOAN_DISBURSEMENT'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Status
          <select value={filters.status} onChange={set('status')}>
            <option value="">Any</option>
            {['COMPLETED', 'ON_HOLD', 'REVERSED', 'FAILED'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      </div>

      <Alert kind="success" onClose={() => setMsg(null)}>{msg}</Alert>
      {txs.error && <Alert>{txs.error.message}</Alert>}

      <div className="table-wrap card flush">
        <table>
          <thead>
            <tr><th>Date</th><th>Reference</th><th>Type</th><th>From</th><th>To</th><th className="num">Amount</th><th>Status</th>{staff && <th />}</tr>
          </thead>
          <tbody>
            {(txs.data?.data || []).map((t) => (
              <tr key={t.id}>
                <td className="nowrap">{dateTime(t.createdAt)}</td>
                <td>
                  <code>{t.referenceNo}</code>
                  <div className="small muted">{t.description}</div>
                  {t.remarks && <div className="small muted">{t.remarks}</div>}
                </td>
                <td>{t.type.replace('_', ' ')}</td>
                <td><code>{t.sourceAccount?.accountNumber || '—'}</code></td>
                <td><code>{t.destinationAccount?.accountNumber || '—'}</code></td>
                <td className={`num ${!staff && mine.has(t.destinationAccountId) ? 'pos' : ''}`}>{peso(t.amount)}</td>
                <td><Badge value={t.status} /></td>
                {staff && (
                  <td>
                    {t.status === 'COMPLETED' && t.type !== 'LOAN_DISBURSEMENT' && (
                      <button className="btn ghost sm" onClick={() => setReversing(t)}>Reverse</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {txs.data?.data?.length === 0 && <Empty>No transactions match these filters.</Empty>}
      </div>
      <Pager meta={txs.data?.meta} onPage={(page) => setFilters({ ...filters, page })} />

      {reversing && (
        <div className="card">
          <h3>Reverse {reversing.referenceNo} ({peso(reversing.amount)})</h3>
          <NoteForm
            label="Reason for reversal"
            placeholder="e.g. Duplicate deposit posted by teller"
            confirmText="Reverse transaction"
            tone="danger"
            onCancel={() => setReversing(null)}
            onSubmit={async (reason) => {
              await api(`/transactions/${reversing.id}/reverse`, { method: 'POST', body: { reason } });
              setMsg(`${reversing.referenceNo} reversed.`);
              setReversing(null);
              txs.reload();
            }}
          />
        </div>
      )}
    </>
  );
}
