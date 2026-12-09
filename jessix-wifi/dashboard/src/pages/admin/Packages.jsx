import { useState } from 'react';
import { api } from '../../api';
import { useApi, ugx, duration, Badge, Loading, PageHeader, Empty, Modal, Field, useSubmit } from '../../components/ui';

const UNITS = { minutes: 1, hours: 60, days: 1440, weeks: 10080 };

function split(minutes) {
  for (const u of ['weeks', 'days', 'hours']) if (minutes % UNITS[u] === 0) return { amount: minutes / UNITS[u], unit: u };
  return { amount: minutes, unit: 'minutes' };
}

export default function Packages() {
  const { data, error, reload } = useApi('/admin/packages');
  const [editing, setEditing] = useState(null);

  const toggle = async (p) => {
    try { await api(`/admin/packages/${p.id}`, { method: 'PATCH', body: { active: !p.active } }); reload(); } catch (e) { alert(e.message); }
  };
  const remove = async (p) => {
    if (!confirm(`Delete package ${p.name}?`)) return;
    try { await api(`/admin/packages/${p.id}`, { method: 'DELETE' }); reload(); } catch (e) { alert(`${e.message}. Packages with sales cannot be deleted; hide it instead.`); }
  };

  return (
    <>
      <PageHeader title="Packages" subtitle="Time-based internet packages customers can buy">
        <button className="btn primary" onClick={() => setEditing({})}>＋ Add package</button>
      </PageHeader>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No packages yet.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Package</th><th>Duration</th><th className="num">Price</th><th className="num">Devices</th><th>Speed limit</th><th>Status</th><th className="num">Sales</th><th></th></tr></thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong>{p.description && <div className="muted small">{p.description}</div>}</td>
                  <td>{duration(p.duration_minutes)}</td>
                  <td className="num">{ugx(p.price)}</td>
                  <td className="num">{p.devices}</td>
                  <td>{p.rate_limit || 'None'}</td>
                  <td><Badge value={p.active ? 'active' : 'disabled'} /></td>
                  <td className="num">{p.sales}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => setEditing(p)}>Edit</button>
                    <button className="link-btn" onClick={() => toggle(p)}>{p.active ? 'Hide' : 'Show'}</button>
                    {p.sales === 0 && <button className="link-btn danger" onClick={() => remove(p)}>Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <PackageForm pkg={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function PackageForm({ pkg, onClose, onSaved }) {
  const isNew = !pkg.id;
  const d = split(pkg.duration_minutes || 60);
  const [form, setForm] = useState({
    name: pkg.name || '', description: pkg.description || '', amount: d.amount, unit: d.unit,
    price: pkg.price ?? '', devices: pkg.devices || 1, rate_limit: pkg.rate_limit || '', sort_order: pkg.sort_order || 0,
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, submit } = useSubmit(async () => {
    const body = {
      name: form.name, description: form.description || null,
      duration_minutes: Number(form.amount) * UNITS[form.unit], price: Number(form.price),
      devices: Number(form.devices), rate_limit: form.rate_limit || null, sort_order: Number(form.sort_order),
    };
    if (isNew) await api('/admin/packages', { method: 'POST', body });
    else await api(`/admin/packages/${pkg.id}`, { method: 'PATCH', body });
    onSaved();
  });
  return (
    <Modal title={isNew ? 'Add package' : `Edit ${pkg.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Name"><input value={form.name} onChange={set('name')} placeholder="1 Day" required /></Field>
        <Field label="Description"><input value={form.description} onChange={set('description')} placeholder="Unlimited for 24 hours" /></Field>
        <div className="row-2">
          <Field label="Duration">
            <div className="input-row">
              <input type="number" min="1" value={form.amount} onChange={set('amount')} required />
              <select value={form.unit} onChange={set('unit')}>{Object.keys(UNITS).map((u) => <option key={u}>{u}</option>)}</select>
            </div>
          </Field>
          <Field label="Price (UGX)"><input type="number" min="0" step="50" value={form.price} onChange={set('price')} required /></Field>
        </div>
        <div className="row-2">
          <Field label="Devices at once" hint="Simultaneous logins allowed"><input type="number" min="1" max="20" value={form.devices} onChange={set('devices')} /></Field>
          <Field label="Speed limit (optional)" hint="MikroTik upload/download, e.g. 2M/5M"><input value={form.rate_limit} onChange={set('rate_limit')} placeholder="2M/5M" /></Field>
        </div>
        <Field label="Display order" hint="Lower numbers are shown first"><input type="number" value={form.sort_order} onChange={set('sort_order')} /></Field>
        {!isNew && <p className="muted small">Changes apply to new purchases. Codes already sold keep their original time.</p>}
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>{isNew ? 'Add package' : 'Save'}</button>
      </form>
    </Modal>
  );
}
