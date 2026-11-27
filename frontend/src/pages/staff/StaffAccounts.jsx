import { useState } from 'react';
import { api, peso } from '../../api.js';
import { Alert, Badge, Empty, NoteForm, Pager, useApi } from '../../components/ui.jsx';

export default function StaffAccounts() {
  const [filters, setFilters] = useState({ status: '', type: '', page: 1, limit: 15 });
  const accounts = useApi('/accounts', filters);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value, page: 1 });

  return (
    <>
      <div className="page-head"><h1>Accounts</h1></div>
      <div className="card row gap wrap end filters">
        <label>Status
          <select value={filters.status} onChange={set('status')}>
            <option value="">Any</option>{['ACTIVE', 'FROZEN', 'CLOSED'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Type
          <select value={filters.type} onChange={set('type')}>
            <option value="">Any</option>{['SAVINGS', 'CHECKING'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <Alert kind="success" onClose={() => setMsg(null)}>{msg}</Alert>

      <div className="table-wrap card flush">
        <table>
          <thead><tr><th>Account no.</th><th>Owner</th><th>Type</th><th className="num">Balance</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(accounts.data?.data || []).map((a) => (
              <tr key={a.id}>
                <td><code>{a.accountNumber}</code><div className="small muted">{a.nickname}</div></td>
                <td>{a.owner?.fullName}<div className="small muted">{a.owner?.email}</div></td>
                <td>{a.type}</td>
                <td className="num">{peso(a.balance)}</td>
                <td><Badge value={a.status} />{a.statusReason && <div className="small muted">{a.statusReason}</div>}</td>
                <td>
                  {a.status === 'ACTIVE' && <button className="btn ghost sm danger" onClick={() => setEditing({ a, status: 'FROZEN' })}>Freeze</button>}
                  {a.status === 'FROZEN' && <button className="btn ghost sm" onClick={() => setEditing({ a, status: 'ACTIVE' })}>Unfreeze</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {accounts.data?.data?.length === 0 && <Empty>No accounts match.</Empty>}
      </div>
      <Pager meta={accounts.data?.meta} onPage={(page) => setFilters({ ...filters, page })} />

      {editing && (
        <div className="card">
          <h3>{editing.status === 'FROZEN' ? 'Freeze' : 'Unfreeze'} account {editing.a.accountNumber}</h3>
          <NoteForm
            label="Reason"
            placeholder={editing.status === 'FROZEN' ? 'Customer reported lost phone' : 'Identity verified at branch'}
            confirmText={editing.status === 'FROZEN' ? 'Freeze account' : 'Unfreeze account'}
            tone={editing.status === 'FROZEN' ? 'danger' : 'primary'}
            onCancel={() => setEditing(null)}
            onSubmit={async (reason) => {
              await api(`/accounts/${editing.a.id}/status`, { method: 'PATCH', body: { status: editing.status, reason } });
              setMsg(`Account ${editing.a.accountNumber} is now ${editing.status}.`);
              setEditing(null);
              accounts.reload();
            }}
          />
        </div>
      )}
    </>
  );
}
