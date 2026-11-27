import { useState } from 'react';
import { api, dateTime, peso } from '../../api.js';
import { Alert, Badge, Empty, NoteForm, Pager, useApi } from '../../components/ui.jsx';

export default function LoanReview() {
  const [filters, setFilters] = useState({ status: 'PENDING', page: 1, limit: 10 });
  const loans = useApi('/loans', filters);
  const [reviewing, setReviewing] = useState(null);
  const [rate, setRate] = useState('');
  const [msg, setMsg] = useState({});

  const disburse = async (loan) => {
    try {
      const { data } = await api(`/loans/${loan.id}/disburse`, { method: 'POST' });
      setMsg({ success: `Loan #${loan.id} disbursed (${data.disbursementTransaction?.referenceNo}).` });
      loans.reload();
    } catch (err) {
      setMsg({ error: err.message });
    }
  };

  return (
    <>
      <div className="page-head"><h1>Loan review</h1></div>
      <div className="section-head">
        <div className="seg">
          {['PENDING', 'APPROVED', 'DISBURSED', 'REJECTED', ''].map((st) => (
            <button key={st || 'all'} className={filters.status === st ? 'on' : ''} onClick={() => setFilters({ ...filters, status: st, page: 1 })}>
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>
      <Alert onClose={() => setMsg({})}>{msg.error}</Alert>
      <Alert kind="success" onClose={() => setMsg({})}>{msg.success}</Alert>

      <div className="table-wrap card flush">
        <table>
          <thead>
            <tr><th>#</th><th>Borrower</th><th>Purpose</th><th className="num">Principal</th><th>Terms</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {(loans.data?.data || []).map((l) => (
              <tr key={l.id}>
                <td>{l.id}</td>
                <td>{l.applicant?.fullName}<div className="small muted">{l.applicant?.email}</div></td>
                <td>{l.purpose}<div className="small muted">Applied {dateTime(l.createdAt)}</div></td>
                <td className="num">{peso(l.principal)}</td>
                <td className="nowrap">{l.termMonths} mo · {l.interestRate}%<div className="small muted">{peso(l.monthlyAmortization)}/mo</div></td>
                <td><Badge value={l.status} /></td>
                <td className="nowrap">
                  {l.status === 'PENDING' && (
                    <>
                      <button className="btn primary sm" onClick={() => { setReviewing({ loan: l, decision: 'APPROVED' }); setRate(''); }}>Approve</button>{' '}
                      <button className="btn ghost sm danger" onClick={() => setReviewing({ loan: l, decision: 'REJECTED' })}>Reject</button>
                    </>
                  )}
                  {l.status === 'APPROVED' && <button className="btn primary sm" onClick={() => disburse(l)}>Disburse</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loans.data?.data?.length === 0 && <Empty>No loans with this status.</Empty>}
      </div>
      <Pager meta={loans.data?.meta} onPage={(page) => setFilters({ ...filters, page })} />

      {reviewing && (
        <div className="card">
          <h3>{reviewing.decision === 'APPROVED' ? 'Approve' : 'Reject'} loan #{reviewing.loan.id} · {peso(reviewing.loan.principal)}</h3>
          <NoteForm
            label="Decision note"
            placeholder={reviewing.decision === 'APPROVED' ? 'Good credit standing, stable income' : 'Insufficient income documents'}
            confirmText={reviewing.decision === 'APPROVED' ? 'Approve loan' : 'Reject loan'}
            tone={reviewing.decision === 'APPROVED' ? 'primary' : 'danger'}
            extra={
              reviewing.decision === 'APPROVED' && (
                <label>Override annual rate % (optional, standard is {reviewing.loan.interestRate}%)
                  <input type="number" min="1" max="36" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} />
                </label>
              )
            }
            onCancel={() => setReviewing(null)}
            onSubmit={async (note) => {
              const body = { decision: reviewing.decision, note };
              if (rate) body.interestRate = Number(rate);
              await api(`/loans/${reviewing.loan.id}/review`, { method: 'PATCH', body });
              setMsg({ success: `Loan #${reviewing.loan.id} ${reviewing.decision.toLowerCase()}.` });
              setReviewing(null);
              loans.reload();
            }}
          />
        </div>
      )}
    </>
  );
}
