import { useState } from 'react';
import { api, qs } from '../../api';
import { useApi, dateTime, Badge, Method, Loading, PageHeader, Pagination, Empty, Modal, Field, useSubmit, AccessResult } from '../../components/ui';

export default function AccessCodes({ role }) {
  const isAdmin = role === 'admin';
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [granting, setGranting] = useState(false);
  const { data, error, reload } = useApi(`/${role}/subscriptions${qs({ status, search, page, pageSize: 50 })}`);

  const disable = async (s) => {
    if (!confirm(`Disable access code ${s.access_code}? The customer will be disconnected and cannot log in again.`)) return;
    try {
      const r = await api(`/${role}/subscriptions/${s.id}/disable`, { method: 'POST' });
      if (r.sessions > r.kicked) alert('The code is disabled. The router did not confirm the disconnect, so an open session ends at its next re-login.');
      reload();
    } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Access codes" subtitle="Every package bought becomes one access code that logs in through FreeRADIUS">
        {isAdmin && <button className="btn ghost" onClick={() => setGranting(true)}>Give free access</button>}
      </PageHeader>
      <div className="filters">
        <input placeholder="Search code or phone" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <div className="segmented">
          {[['active', 'Active'], ['expired', 'Expired'], ['disabled', 'Disabled'], ['', 'All']].map(([v, l]) => (
            <button key={v} className={status === v ? 'on' : ''} onClick={() => { setPage(1); setStatus(v); }}>{l}</button>
          ))}
        </div>
      </div>
      {!data ? <Loading error={error} /> : data.rows.length === 0 ? <Empty>No access codes here.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr><th>Code</th><th>Status</th><th>Package</th><th>Customer</th><th>Bought with</th><th>Site</th>{isAdmin && <th>Vendor</th>}<th>Started</th><th>Expires</th><th></th></tr>
            </thead>
            <tbody>
              {data.rows.map((s) => (
                <tr key={s.id}>
                  <td className="mono strong">{s.access_code}</td>
                  <td><Badge value={s.status} />{s.online && <> <Badge value="online" /></>}</td>
                  <td>{s.package_name}</td>
                  <td>{s.phone ? `+${s.phone}` : '—'}{s.customer_name && <div className="muted small">{s.customer_name}</div>}</td>
                  <td><Method value={s.source} /></td>
                  <td>{s.site_name || '—'}</td>
                  {isAdmin && <td>{s.vendor_name || 'Jessix'}</td>}
                  <td className="nowrap">{dateTime(s.activated_at)}</td>
                  <td className="nowrap">{dateTime(s.expires_at)}</td>
                  <td>{s.status === 'active' && <button className="link-btn danger" onClick={() => disable(s)}>Disable</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} pageSize={50} total={data.total} onPage={setPage} />
        </div>
      )}
      {granting && <GrantModal onClose={() => { setGranting(false); reload(); }} />}
    </>
  );
}

function GrantModal({ onClose }) {
  const packages = useApi('/admin/packages');
  const [form, setForm] = useState({ package_id: '', phone: '' });
  const [access, setAccess] = useState(null);
  const { busy, error, submit } = useSubmit(async () => {
    setAccess(await api('/admin/subscriptions', { method: 'POST', body: { package_id: Number(form.package_id), phone: form.phone || null } }));
  });
  return (
    <Modal title="Give free access" onClose={onClose}>
      {access ? <AccessResult access={access} onClose={onClose} /> : (
        <form className="form" onSubmit={submit}>
          <p className="muted small">For compensation, staff or testing. No money is recorded.</p>
          <Field label="Package">
            <select value={form.package_id} onChange={(e) => setForm({ ...form, package_id: e.target.value })} required>
              <option value="">Choose…</option>
              {(packages.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Customer phone (optional)"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0772123456" /></Field>
          {error && <div className="notice error">{error}</div>}
          <button className="btn primary" disabled={busy}>Create access code</button>
        </form>
      )}
    </Modal>
  );
}
