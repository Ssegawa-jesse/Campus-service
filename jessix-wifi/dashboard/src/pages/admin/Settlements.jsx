import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../../api';
import { useApi, ugx, dateTime, Badge, Loading, PageHeader, Empty, Field, useSubmit } from '../../components/ui';

export default function Settlements() {
  const [params] = useSearchParams();
  const vendors = useApi('/admin/vendors');
  const [vendorId, setVendorId] = useState(params.get('vendor') || '');
  const list = useApi(`/admin/settlements${qs({ vendor_id: vendorId })}`);
  const [form, setForm] = useState({ type: 'remittance', amount: '', note: '' });
  const [done, setDone] = useState('');
  const vendor = (vendors.data || []).find((v) => String(v.id) === vendorId);

  const { busy, error, submit } = useSubmit(async () => {
    const r = await api('/admin/settlements', { method: 'POST', body: { vendor_id: Number(vendorId), type: form.type, amount: Number(form.amount), note: form.note || null } });
    setDone(`Recorded. New position: ${r.account.summary}.`);
    setForm({ ...form, amount: '', note: '' });
    vendors.reload();
    list.reload();
  });

  const suggest = () => {
    if (!vendor) return;
    const b = vendor.account.balance;
    if (b < 0) setForm({ ...form, type: 'remittance', amount: String(-b) });
    else if (b > 0) setForm({ ...form, type: 'payout', amount: String(b) });
  };

  return (
    <>
      <PageHeader title="Settlements" subtitle="Money moving between Jessix and vendors" />
      <div className="grid-2">
        <form className="card form" onSubmit={submit}>
          <h2>Record a settlement</h2>
          <Field label="Vendor">
            <select value={vendorId} onChange={(e) => { setDone(''); setVendorId(e.target.value); }} required>
              <option value="">Choose…</option>
              {(vendors.data || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </Field>
          {vendor && (
            <div className={`notice ${vendor.account.balance === 0 ? 'success' : 'info'}`}>
              {vendor.account.summary}.{' '}
              {vendor.account.balance !== 0 && <button type="button" className="link-btn" onClick={suggest}>Settle the full amount</button>}
            </div>
          )}
          <Field label="Type">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="remittance">Remittance: vendor paid Jessix (cash & voucher sales)</option>
              <option value="payout">Payout: Jessix paid vendor (commission)</option>
            </select>
          </Field>
          <Field label="Amount (UGX)"><input type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></Field>
          <Field label="Note"><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. MoMo ref 123456" /></Field>
          {error && <div className="notice error">{error}</div>}
          {done && <div className="notice success">{done}</div>}
          <button className="btn primary" disabled={busy || !vendorId}>Record</button>
        </form>
        <div className="card">
          <h2>How balances work</h2>
          <ul className="explain">
            <li><strong>Mobile Money</strong> sales are paid to Jessix, so Jessix owes the vendor their commission.</li>
            <li><strong>Cash and voucher</strong> sales are paid to the vendor, so the vendor owes Jessix the price minus commission.</li>
            <li>A <strong>payout</strong> or <strong>remittance</strong> brings the balance back towards zero.</li>
          </ul>
        </div>
      </div>
      <h2 className="section-title">History</h2>
      {!list.data ? <Loading error={list.error} /> : list.data.length === 0 ? <Empty>No settlements recorded yet.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Date</th><th>Vendor</th><th>Type</th><th className="num">Amount</th><th>Note</th><th>Recorded by</th></tr></thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td className="nowrap">{dateTime(s.created_at)}</td>
                  <td>{s.vendor_name}</td>
                  <td><Badge value={s.type} /></td>
                  <td className="num">{ugx(s.amount)}</td>
                  <td>{s.note || '—'}</td>
                  <td>{s.recorded_by_name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
