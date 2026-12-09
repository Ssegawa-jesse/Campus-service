import { useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { useApi, dateTime, Badge, Loading, PageHeader, Modal, Field, useSubmit } from '../../components/ui';

export default function Users() {
  const { user: me } = useAuth();
  const { data, error, reload } = useApi('/admin/users');
  const [adding, setAdding] = useState(false);

  const toggle = async (u) => {
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }); reload(); } catch (e) { alert(e.message); }
  };
  const reset = async (u) => {
    const password = prompt(`New password for ${u.email} (at least 8 characters):`);
    if (!password) return;
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { password } }); alert('Password changed.'); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Dashboard users" subtitle="Administrators and vendor logins">
        <button className="btn primary" onClick={() => setAdding(true)}>＋ Add administrator</button>
      </PageHeader>
      {!data ? <Loading error={error} /> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Vendor</th><th>Status</th><th>Last login</th><th></th></tr></thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td className="cap">{u.role}</td>
                  <td>{u.vendor_name || '—'}</td>
                  <td><Badge value={u.active ? 'active' : 'disabled'} /></td>
                  <td className="nowrap">{dateTime(u.last_login_at)}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => reset(u)}>Reset password</button>
                    {u.id !== me.id && <button className="link-btn danger" onClick={() => toggle(u)}>{u.active ? 'Disable' : 'Enable'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && <AddAdmin onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}

function AddAdmin({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, submit } = useSubmit(async () => {
    await api('/admin/users', { method: 'POST', body: form });
    onSaved();
  });
  return (
    <Modal title="Add administrator" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Name"><input value={form.name} onChange={set('name')} required /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} required /></Field>
        <Field label="Password" hint="At least 8 characters"><input type="text" value={form.password} onChange={set('password')} minLength={8} required /></Field>
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>Add administrator</button>
      </form>
    </Modal>
  );
}
