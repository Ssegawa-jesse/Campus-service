import { useState } from 'react';
import { api } from '../../api';
import { useApi, Badge, Loading, PageHeader, Empty, Modal, Field, useSubmit } from '../../components/ui';

export default function Sites() {
  const { data, error, reload } = useApi('/admin/sites');
  const vendors = useApi('/admin/vendors');
  const [editing, setEditing] = useState(null);
  const [setup, setSetup] = useState(null);
  const [notice, setNotice] = useState('');

  const remove = async (s) => {
    if (!confirm(`Delete site ${s.name}? Its router will no longer be able to use FreeRADIUS.`)) return;
    try { await api(`/admin/sites/${s.id}`, { method: 'DELETE' }); reload(); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Sites & routers" subtitle="Each site is a MikroTik hotspot registered as a FreeRADIUS client">
        <button className="btn primary" onClick={() => setEditing({})}>＋ Add site</button>
      </PageHeader>
      {notice && <div className="notice info">{notice}</div>}
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No sites yet. Add your first MikroTik router.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Site</th><th>Code</th><th>Router IP</th><th>Owner</th><th>Status</th><th className="num">Online</th><th></th></tr></thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong>{s.location && <div className="muted small">{s.location}</div>}</td>
                  <td className="mono">{s.code}</td>
                  <td className="mono">{s.router_ip}</td>
                  <td>{s.vendor_name || 'Jessix'}</td>
                  <td><Badge value={s.status} /></td>
                  <td className="num">{s.online}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => setSetup(s)}>Router setup</button>
                    <button className="link-btn" onClick={() => setEditing(s)}>Edit</button>
                    <button className="link-btn danger" onClick={() => remove(s)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <SiteForm
          site={editing}
          vendors={vendors.data || []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
            setNotice('Saved. Restart FreeRADIUS (sudo systemctl restart freeradius) so it loads router changes.');
          }}
        />
      )}
      {setup && <RouterSetup site={setup} onClose={() => setSetup(null)} />}
    </>
  );
}

function SiteForm({ site, vendors, onClose, onSaved }) {
  const isNew = !site.id;
  const [form, setForm] = useState({
    name: site.name || '', code: site.code || '', location: site.location || '',
    vendor_id: site.vendor_id ? String(site.vendor_id) : '', router_ip: site.router_ip || '',
    radius_secret: site.radius_secret || '', status: site.status || 'active',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, submit } = useSubmit(async () => {
    const body = { ...form, vendor_id: form.vendor_id ? Number(form.vendor_id) : null, location: form.location || null };
    if (isNew) await api('/admin/sites', { method: 'POST', body });
    else await api(`/admin/sites/${site.id}`, { method: 'PATCH', body });
    onSaved();
  });
  const randomSecret = () => {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    setForm({ ...form, radius_secret: Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20) });
  };
  return (
    <Modal title={isNew ? 'Add site' : `Edit ${site.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="row-2">
          <Field label="Site name"><input value={form.name} onChange={set('name')} placeholder="MUBS Main Campus" required /></Field>
          <Field label="Site code" hint="Used in the portal link, e.g. mubs-main"><input value={form.code} onChange={set('code')} pattern="[a-zA-Z0-9-]{2,40}" required /></Field>
        </div>
        <Field label="Location"><input value={form.location} onChange={set('location')} placeholder="Nakawa, Kampala" /></Field>
        <Field label="Owner (vendor)" hint="Vendor who earns commission on Mobile Money sales at this site">
          <select value={form.vendor_id} onChange={set('vendor_id')}>
            <option value="">Jessix (no vendor)</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </Field>
        <div className="row-2">
          <Field label="Router IP" hint="The address FreeRADIUS sees requests coming from"><input value={form.router_ip} onChange={set('router_ip')} placeholder="10.10.0.2" required /></Field>
          <Field label="RADIUS secret">
            <div className="input-row">
              <input value={form.radius_secret} onChange={set('radius_secret')} minLength={6} required />
              <button type="button" className="btn ghost small" onClick={randomSecret}>Generate</button>
            </div>
          </Field>
        </div>
        {!isNew && (
          <Field label="Status">
            <select value={form.status} onChange={set('status')}><option value="active">Active</option><option value="disabled">Disabled</option></select>
          </Field>
        )}
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>{isNew ? 'Add site' : 'Save'}</button>
      </form>
    </Modal>
  );
}

function RouterSetup({ site, onClose }) {
  const radiusIp = '<FREERADIUS_SERVER_IP>';
  const portal = `${window.location.origin}/portal/`;
  const host = window.location.hostname;
  const script = `# Jessix WiFi - MikroTik setup for site "${site.code}"
# Run in the MikroTik terminal (assumes a hotspot already exists, e.g. made with /ip hotspot setup)
/radius add service=hotspot address=${radiusIp} secret="${site.radius_secret}" authentication-port=1812 accounting-port=1813 timeout=3s
/radius incoming set accept=yes port=3799
/ip hotspot profile set [find] use-radius=yes radius-accounting=yes radius-interim-update=5m login-by=http-pap,http-chap
/ip hotspot walled-garden add dst-host=${host} comment="Jessix portal"
/ip hotspot walled-garden ip add dst-address=${radiusIp} action=accept comment="Jessix RADIUS"
# For live Mobile Money with Flutterwave also allow its checkout pages:
/ip hotspot walled-garden add dst-host=*.flutterwave.com comment="Payments"
# Then upload portal/mikrotik/login.html and alogin.html to the router's "hotspot" folder,
# with PORTAL_URL = ${portal} and SITE_CODE = ${site.code}`;
  return (
    <Modal title={`Router setup: ${site.name}`} onClose={onClose} wide>
      <p className="muted small">Replace {radiusIp} with your FreeRADIUS server address. The router must reach it from IP {site.router_ip}.</p>
      <pre className="code-block">{script}</pre>
      <button className="btn ghost" onClick={() => navigator.clipboard.writeText(script)}>Copy</button>
    </Modal>
  );
}
