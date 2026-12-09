import { useState } from 'react';
import { api } from '../../api';
import { useApi, ugx, duration, PageHeader, Field, useSubmit, AccessResult, Loading } from '../../components/ui';

export default function CashSale({ role }) {
  const isAdmin = role === 'admin';
  const packages = useApi(`/${role}/packages`);
  const sites = useApi(`/${role}/sites`);
  const vendors = useApi(isAdmin ? '/admin/vendors' : null);
  const empty = { package_id: '', site_id: '', vendor_id: '', phone: '', name: '' };
  const [form, setForm] = useState(empty);
  const [access, setAccess] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const { busy, error, submit } = useSubmit(async () => {
    const body = { package_id: Number(form.package_id), phone: form.phone || null, name: form.name || null, site_id: form.site_id ? Number(form.site_id) : null };
    if (isAdmin) body.vendor_id = form.vendor_id ? Number(form.vendor_id) : null;
    setAccess(await api(`/${role}/sales/cash`, { method: 'POST', body }));
    setForm(empty);
  });

  if (!packages.data) return <Loading error={packages.error} />;
  const pkgList = isAdmin ? packages.data.filter((p) => p.active) : packages.data;
  const siteList = (sites.data || []).filter((s) => s.status === 'active' && (!isAdmin || !form.vendor_id || String(s.vendor_id) === form.vendor_id));
  const chosen = pkgList.find((p) => String(p.id) === form.package_id);

  return (
    <>
      <PageHeader title="Cash sale" subtitle="The customer paid you cash: create their access code now" />
      {access ? (
        <div className="card narrow"><AccessResult access={access} onClose={() => setAccess(null)} /></div>
      ) : (
        <form className="card form narrow" onSubmit={submit}>
          <Field label="Package">
            <div className="pkg-pick">
              {pkgList.map((p) => (
                <button type="button" key={p.id} className={String(p.id) === form.package_id ? 'on' : ''} onClick={() => setForm({ ...form, package_id: String(p.id) })}>
                  <strong>{p.name}</strong>
                  <span>{ugx(p.price)}</span>
                  <small>{duration(p.duration_minutes)}</small>
                </button>
              ))}
            </div>
          </Field>
          {isAdmin && (
            <Field label="Sold by vendor" hint="Leave empty for a direct Jessix sale">
              <select value={form.vendor_id} onChange={(e) => setForm({ ...form, vendor_id: e.target.value, site_id: '' })}>
                <option value="">Jessix (no vendor)</option>
                {(vendors.data || []).filter((v) => v.status === 'active').map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Site (optional)">
            <select value={form.site_id} onChange={set('site_id')}>
              <option value="">Any site</option>
              {siteList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <div className="row-2">
            <Field label="Customer phone" hint="Optional: the code is sent by SMS"><input value={form.phone} onChange={set('phone')} placeholder="0772123456" inputMode="tel" /></Field>
            <Field label="Customer name"><input value={form.name} onChange={set('name')} placeholder="Optional" /></Field>
          </div>
          {error && <div className="notice error">{error}</div>}
          <button className="btn primary" disabled={busy || !form.package_id}>
            {chosen ? `Received ${ugx(chosen.price)}: create access code` : 'Choose a package'}
          </button>
        </form>
      )}
    </>
  );
}
