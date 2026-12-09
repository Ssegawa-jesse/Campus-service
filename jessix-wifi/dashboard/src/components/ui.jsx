import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

/** Load data from the API; returns { data, error, loading, reload }. */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const load = useCallback(() => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true }));
    api(path)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => setState({ data: null, error: error.message, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}

export const ugx = (n) => `UGX ${Number(n || 0).toLocaleString('en-US')}`;

export function dateTime(v) {
  if (!v) return '—';
  return new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function duration(minutes) {
  if (minutes % 10080 === 0) return `${minutes / 10080} wk`;
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'}`;
  if (minutes % 60 === 0) return `${minutes / 60} hr${minutes === 60 ? '' : 's'}`;
  return `${minutes} min`;
}

export function bytes(n) {
  const v = Number(n || 0);
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)} GB`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)} MB`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(0)} KB`;
  return `${v} B`;
}

const BADGE = {
  success: 'good', active: 'good', unused: 'info', online: 'good',
  pending: 'warn', used: 'muted', expired: 'muted', suspended: 'bad',
  failed: 'bad', disabled: 'bad', void: 'bad',
  payout: 'info', remittance: 'info',
};
const ICON = { good: '●', warn: '◐', bad: '✕', info: '○', muted: '–' };

/** Status pill: colour plus an icon and the word, never colour alone. */
export function Badge({ value }) {
  const kind = BADGE[value] || 'muted';
  return (
    <span className={`badge ${kind}`}>
      <span aria-hidden="true">{ICON[kind]}</span> {String(value).replace('_', ' ')}
    </span>
  );
}

export function Method({ value }) {
  const label = { mobile_money: 'Mobile Money', voucher: 'Voucher', cash: 'Cash', admin: 'Free (admin)' }[value] || value;
  return <span className="method">{label}</span>;
}

export function Loading({ error }) {
  if (error) return <div className="notice error">{error}</div>;
  return <div className="loading">Loading…</div>;
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="pagination">
      <button className="btn ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>‹ Prev</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/** Form helper: handles busy state and error message for a submit action. */
export function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit, setError };
}

/** Shows a freshly created access code (cash sale, free access). */
export function AccessResult({ access, onClose }) {
  return (
    <div className="access-result">
      <p className="muted">Give the customer this access code</p>
      <p className="code-big">{access.code}</p>
      <p>{access.package} · valid until {dateTime(access.expires_at)}</p>
      <p className="muted small">They enter it on the WiFi page under “I have a code”. It is also sent by SMS when a phone number was given.</p>
      <button className="btn primary" onClick={onClose}>Done</button>
    </div>
  );
}
