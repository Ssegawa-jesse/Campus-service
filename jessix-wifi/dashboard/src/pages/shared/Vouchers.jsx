import { useState } from 'react';
import { api, qs } from '../../api';
import { useApi, ugx, dateTime, duration, Badge, Loading, PageHeader, Pagination, Empty, Modal, Field, useSubmit } from '../../components/ui';

export default function Vouchers({ role }) {
  const isAdmin = role === 'admin';
  const [status, setStatus] = useState('unused');
  const [batch, setBatch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [printing, setPrinting] = useState(null);
  const { data, error, reload } = useApi(`/${role}/vouchers${qs({ status, batch_id: batch, search, page, pageSize: 100 })}`);
  const batches = useApi(`/${role}/voucher-batches`);

  const voidOne = async (v) => {
    if (!confirm(`Cancel voucher ${v.code}? It will no longer work.`)) return;
    try { await api(`/${role}/vouchers/${v.id}/void`, { method: 'POST' }); reload(); } catch (e) { alert(e.message); }
  };

  const printBatch = async (batchId) => {
    try {
      const d = await api(`/${role}/vouchers${qs({ batch_id: batchId, status: 'unused', pageSize: 500 })}`);
      setPrinting(d.rows);
    } catch (e) { alert(e.message); }
  };

  if (printing) return <PrintSheet vouchers={printing} onClose={() => setPrinting(null)} />;

  return (
    <>
      <PageHeader title="Vouchers" subtitle="Printed codes you sell for cash. The customer enters the code on the WiFi page.">
        <button className="btn primary" onClick={() => setGenerating(true)}>＋ Generate vouchers</button>
      </PageHeader>

      {batches.data && batches.data.length > 0 && (
        <div className="card">
          <h2>Batches</h2>
          <table className="table compact">
            <thead><tr><th>Created</th><th>Package</th>{isAdmin && <th>Vendor</th>}<th className="num">Used</th><th>Note</th><th></th></tr></thead>
            <tbody>
              {batches.data.slice(0, 8).map((b) => (
                <tr key={b.id}>
                  <td className="nowrap">{dateTime(b.created_at)}</td>
                  <td>{b.package_name}</td>
                  {isAdmin && <td>{b.vendor_name || 'Jessix'}</td>}
                  <td className="num">{b.used} / {b.quantity}</td>
                  <td>{b.note || '—'}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => { setPage(1); setBatch(String(b.id)); }}>View</button>
                    <button className="link-btn" onClick={() => printBatch(b.id)}>Print unused</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="filters">
        <input placeholder="Search code" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <div className="segmented">
          {[['unused', 'Unused'], ['used', 'Used'], ['void', 'Cancelled'], ['', 'All']].map(([v, l]) => (
            <button key={v} className={status === v ? 'on' : ''} onClick={() => { setPage(1); setStatus(v); }}>{l}</button>
          ))}
        </div>
        {batch && <button className="btn ghost small" onClick={() => setBatch('')}>Batch #{batch} ✕</button>}
      </div>

      {!data ? <Loading error={error} /> : data.rows.length === 0 ? <Empty>No vouchers here. Generate a batch to start selling.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Code</th><th>Status</th><th>Package</th><th className="num">Price</th>{isAdmin && <th>Vendor</th>}<th>Created</th><th>Used</th><th></th></tr></thead>
            <tbody>
              {data.rows.map((v) => (
                <tr key={v.id}>
                  <td className="mono strong">{v.code}</td>
                  <td><Badge value={v.status} /></td>
                  <td>{v.package_name}</td>
                  <td className="num">{ugx(v.price)}</td>
                  {isAdmin && <td>{v.vendor_name || 'Jessix'}</td>}
                  <td className="nowrap">{dateTime(v.created_at)}</td>
                  <td className="nowrap">{dateTime(v.used_at)}</td>
                  <td>{v.status === 'unused' && <button className="link-btn danger" onClick={() => voidOne(v)}>Cancel</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} pageSize={100} total={data.total} onPage={setPage} />
        </div>
      )}

      {generating && (
        <GenerateModal
          role={role}
          onClose={() => setGenerating(false)}
          onDone={(result) => { setGenerating(false); reload(); batches.reload(); setPrinting(result.vouchers.map((v) => ({ ...v, package_name: result.package.name, duration_minutes: result.package.duration_minutes }))); }}
        />
      )}
    </>
  );
}

function GenerateModal({ role, onClose, onDone }) {
  const isAdmin = role === 'admin';
  const packages = useApi(`/${role}/packages`);
  const vendors = useApi(isAdmin ? '/admin/vendors' : null);
  const [form, setForm] = useState({ package_id: '', quantity: 20, vendor_id: '', note: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { busy, error, submit } = useSubmit(async () => {
    const body = { package_id: Number(form.package_id), quantity: Number(form.quantity), note: form.note || null };
    if (isAdmin) body.vendor_id = form.vendor_id ? Number(form.vendor_id) : null;
    onDone(await api(`/${role}/vouchers/generate`, { method: 'POST', body }));
  });
  const pkgs = (packages.data || []).filter((p) => p.active !== false);
  return (
    <Modal title="Generate vouchers" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Package">
          <select value={form.package_id} onChange={set('package_id')} required>
            <option value="">Choose…</option>
            {pkgs.map((p) => <option key={p.id} value={p.id}>{p.name} · {ugx(p.price)}</option>)}
          </select>
        </Field>
        <Field label="How many" hint="1 to 500">
          <input type="number" min="1" max="500" value={form.quantity} onChange={set('quantity')} required />
        </Field>
        {isAdmin && (
          <Field label="For vendor" hint="The vendor who sells them and earns commission">
            <select value={form.vendor_id} onChange={set('vendor_id')}>
              <option value="">Jessix (no vendor)</option>
              {(vendors.data || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Note (optional)"><input value={form.note} onChange={set('note')} placeholder="e.g. For the library kiosk" /></Field>
        <p className="muted small">Vouchers are free to create. A sale is recorded only when a customer uses one.</p>
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Generating…' : 'Generate and print'}</button>
      </form>
    </Modal>
  );
}

function PrintSheet({ vouchers, onClose }) {
  return (
    <div className="print-sheet">
      <div className="print-toolbar no-print">
        <button className="btn ghost" onClick={onClose}>‹ Back</button>
        <span>{vouchers.length} voucher{vouchers.length === 1 ? '' : 's'}</span>
        <button className="btn primary" onClick={() => window.print()}>Print</button>
      </div>
      {vouchers.length === 0 ? <Empty>No unused vouchers in this batch.</Empty> : (
        <div className="voucher-grid">
          {vouchers.map((v) => (
            <div className="voucher" key={v.id}>
              <div className="voucher-top">
                <strong>Jessix WiFi</strong>
                <span>{ugx(v.price)}</span>
              </div>
              <div className="voucher-pkg">{v.package_name} · {duration(v.duration_minutes)}</div>
              <div className="voucher-code">{v.code}</div>
              <div className="voucher-help">Connect to Jessix WiFi → Voucher → enter code</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
