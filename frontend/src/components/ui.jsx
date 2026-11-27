import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

/** Loads data from the API and exposes { data, error, loading, reload }. */
export function useApi(path, query) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const key = JSON.stringify(query || {});
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    api(path, { query })
      .then(({ data }) => setState({ data, error: null, loading: false }))
      .catch((error) => setState({ data: null, error, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}

export function Alert({ kind = 'error', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <div style={{ whiteSpace: 'pre-line' }}>{children}</div>
      {onClose && (
        <button className="alert-x" onClick={onClose} aria-label="Dismiss">×</button>
      )}
    </div>
  );
}

const TONE = {
  ACTIVE: 'ok', COMPLETED: 'ok', CLEARED: 'ok', APPROVED: 'ok', DISBURSED: 'info',
  FROZEN: 'warn', ON_HOLD: 'warn', PENDING: 'warn', OPEN: 'warn',
  CLOSED: 'muted', REVERSED: 'muted',
  FAILED: 'bad', REJECTED: 'bad', CONFIRMED: 'bad',
};

export function Badge({ value }) {
  return <span className={`badge badge-${TONE[value] || 'muted'}`}>{String(value).replace('_', ' ')}</span>;
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn ghost sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>‹ Prev</button>
      <span>Page {meta.page} of {meta.totalPages} · {meta.total} records</span>
      <button className="btn ghost sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>Next ›</button>
    </div>
  );
}

/** Inline prompt used instead of window.prompt() for notes/reasons. */
export function NoteForm({ label, placeholder, confirmText, tone = 'primary', onSubmit, onCancel, extra }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(note);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <form className="note-form" onSubmit={submit}>
      <label>
        {label}
        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder={placeholder} required minLength={5} />
      </label>
      {extra}
      <Alert>{error}</Alert>
      <div className="row gap">
        <button className={`btn ${tone}`} disabled={busy}>{busy ? 'Saving…' : confirmText}</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
