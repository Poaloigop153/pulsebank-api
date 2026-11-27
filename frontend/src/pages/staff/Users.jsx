import { useState } from 'react';
import { api, dateTime } from '../../api.js';
import { useAuth } from '../../App.jsx';
import { Alert, Badge, Empty, Pager, useApi } from '../../components/ui.jsx';

const BLANK = { fullName: '', email: '', password: '', phone: '', role: 'STAFF' };

export default function Users() {
  const { user } = useAuth();
  const admin = user.role === 'ADMIN';
  const [filters, setFilters] = useState({ role: '', search: '', page: 1, limit: 15 });
  const users = useApi('/users', filters);
  const [form, setForm] = useState(BLANK);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const act = async (fn, success) => {
    try {
      await fn();
      setMsg({ success });
      users.reload();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  const create = (e) => {
    e.preventDefault();
    const body = { ...form };
    if (!body.phone) delete body.phone;
    act(async () => {
      await api('/users', { method: 'POST', body });
      setForm(BLANK);
      setAdding(false);
    }, `User ${form.email} created.`);
  };

  return (
    <>
      <div className="page-head"><h1>Users</h1></div>
      <div className="card row gap wrap end filters">
        <label className="grow">Search<input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })} placeholder="Name or email" /></label>
        <label>Role
          <select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value, page: 1 })}>
            <option value="">Any</option>{['CUSTOMER', 'STAFF', 'ADMIN'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        {admin && <button className="btn primary" onClick={() => setAdding((a) => !a)}>{adding ? 'Cancel' : '+ New user'}</button>}
      </div>

      {adding && (
        <form className="card grid form-grid" onSubmit={create}>
          <label>Full name<input value={form.fullName} onChange={set('fullName')} required /></label>
          <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Temporary password<input value={form.password} onChange={set('password')} required placeholder="e.g. Teller@1234" /></label>
          <label>Mobile (optional)<input value={form.phone} onChange={set('phone')} /></label>
          <label>Role
            <select value={form.role} onChange={set('role')}>{['CUSTOMER', 'STAFF', 'ADMIN'].map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <div className="row end"><button className="btn primary">Create user</button></div>
        </form>
      )}

      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert kind="success" onClose={() => setMsg({})}>{msg.success}</Alert>

      <div className="table-wrap card flush">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Joined</th>{admin && <th />}</tr></thead>
          <tbody>
            {(users.data?.data || []).map((u) => (
              <tr key={u.id}>
                <td>{u.fullName}<div className="small muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</div></td>
                <td><span className={`role role-${u.role.toLowerCase()}`}>{u.role}</span></td>
                <td><Badge value={u.isActive ? 'ACTIVE' : 'CLOSED'} /></td>
                <td className="nowrap">{dateTime(u.createdAt)}</td>
                {admin && (
                  <td className="nowrap">
                    {u.id !== user.id && (
                      <>
                        <button className="btn ghost sm" onClick={() => act(() => api(`/users/${u.id}`, { method: 'PATCH', body: { isActive: !u.isActive } }), `${u.email} ${u.isActive ? 'deactivated' : 'activated'}.`)}>
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>{' '}
                        <button className="btn ghost sm danger" onClick={() => act(() => api(`/users/${u.id}`, { method: 'DELETE' }), `${u.email} deleted.`)}>Delete</button>
                      </>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {users.data?.data?.length === 0 && <Empty>No users found.</Empty>}
      </div>
      <Pager meta={users.data?.meta} onPage={(page) => setFilters({ ...filters, page })} />
    </>
  );
}
