import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { useApi, ugx, Badge, Loading, PageHeader, Empty, Modal, Field, useSubmit } from '../../components/ui';

export default function Vendors() {
  const { data, error, reload } = useApi('/admin/vendors');
  const [editing, setEditing] = useState(null); // {} for new

  const toggle = async (v) => {
    const status = v.status === 'active' ? 'suspended' : 'active';
    if (status === 'suspended' && !confirm(`Suspend ${v.name}? They will not be able to log in. Their customers keep working.`)) return;
    try { await api(`/admin/vendors/${v.id}`, { method: 'PATCH', body: { status } }); reload(); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Vendors" subtitle="Resellers and hotspot owners who earn commission">
        <button className="btn primary" onClick={() => setEditing({})}>＋ Add vendor</button>
      </PageHeader>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No vendors yet.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr><th>Vendor</th><th>Login</th><th>Status</th><th className="num">Commission</th><th className="num">Sites</th><th className="num">Total sales</th><th className="num">Earned</th><th className="num">Balance</th><th></th></tr>
            </thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.name}</strong>{v.business_name && <div className="muted small">{v.business_name}</div>}{v.phone && <div className="muted small">+{v.phone}</div>}</td>
                  <td className="small">{v.login_email}</td>
                  <td><Badge value={v.status} /></td>
                  <td className="num">{Number(v.commission_rate)}%</td>
                  <td className="num">{v.sites}</td>
                  <td className="num">{ugx(v.account.total_sales)}</td>
                  <td className="num">{ugx(v.account.total_commission)}</td>
                  <td className="num">
                    <span className={v.account.balance < 0 ? 'neg' : ''}>{ugx(Math.abs(v.account.balance))}</span>
                    <div className="muted small">{v.account.balance > 0 ? 'Jessix owes' : v.account.balance < 0 ? 'Vendor owes' : 'Settled'}</div>
                  </td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => setEditing(v)}>Edit</button>
                    <Link className="link-btn" to={`/admin/settlements?vendor=${v.id}`}>Settle</Link>
                    <button className="link-btn danger" onClick={() => toggle(v)}>{v.status === 'active' ? 'Suspend' : 'Activate'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <VendorForm vendor={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function VendorForm({ vendor, onClose, onSaved }) {
  const isNew = !vendor.id;
  const [form, setForm] = useState({
    name: vendor.name || '',
    business_name: vendor.business_name || '',
    phone: vendor.phone || '',
    email: vendor.email || '',
    commission_rate: vendor.commission_rate ?? 10,
    login_email: '',
    login_password: '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, submit } = useSubmit(async () => {
    const body = { name: form.name, business_name: form.business_name || null, phone: form.phone || null, email: form.email || null, commission_rate: Number(form.commission_rate) };
    if (isNew) await api('/admin/vendors', { method: 'POST', body: { ...body, login_email: form.login_email, login_password: form.login_password } });
    else await api(`/admin/vendors/${vendor.id}`, { method: 'PATCH', body });
    onSaved();
  });
  return (
    <Modal title={isNew ? 'Add vendor' : `Edit ${vendor.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="row-2">
          <Field label="Contact name"><input value={form.name} onChange={set('name')} required /></Field>
          <Field label="Business name"><input value={form.business_name} onChange={set('business_name')} /></Field>
        </div>
        <div className="row-2">
          <Field label="Phone"><input value={form.phone} onChange={set('phone')} placeholder="0772123456" /></Field>
          <Field label="Contact email"><input type="email" value={form.email} onChange={set('email')} /></Field>
        </div>
        <Field label="Commission (%)" hint="Share of each sale the vendor keeps">
          <input type="number" min="0" max="100" step="0.5" value={form.commission_rate} onChange={set('commission_rate')} required />
        </Field>
        {isNew && (
          <fieldset className="fieldset">
            <legend>Dashboard login</legend>
            <div className="row-2">
              <Field label="Login email"><input type="email" value={form.login_email} onChange={set('login_email')} required /></Field>
              <Field label="Password" hint="At least 8 characters"><input type="text" value={form.login_password} onChange={set('login_password')} minLength={8} required /></Field>
            </div>
          </fieldset>
        )}
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>{isNew ? 'Create vendor' : 'Save'}</button>
      </form>
    </Modal>
  );
}
