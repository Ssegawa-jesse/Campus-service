import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, qs } from '../../api';
import { useApi, ugx, dateTime, Badge, Method, Loading, PageHeader, Pagination, Empty } from '../../components/ui';

export default function Transactions({ role }) {
  const isAdmin = role === 'admin';
  const [params] = useSearchParams();
  const [f, setF] = useState({ status: '', method: '', from: '', to: '', search: params.get('search') || '', vendor_id: '' });
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const { data, error, reload } = useApi(`/${role}/transactions${qs({ ...f, page, pageSize })}`);
  const vendors = useApi(isAdmin ? '/admin/vendors' : null);
  const set = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value }); };

  const recheck = async (ref) => {
    try { await api(`/admin/transactions/${ref}/recheck`, { method: 'POST' }); reload(); } catch (e) { alert(e.message); }
  };

  const exportCsv = () => {
    const head = ['Date', 'Reference', 'Method', 'Status', 'Amount', 'Commission', 'Phone', 'Package', 'Site', 'Vendor', 'Access code'];
    const lines = data.rows.map((t) => [dateTime(t.created_at), t.reference, t.method, t.status, t.amount, t.vendor_commission, t.phone || '', t.package_name, t.site_name || '', t.vendor_name || '', t.access_code || '']);
    const csv = [head, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `jessix-transactions-page${page}.csv`;
    a.click();
  };

  return (
    <>
      <PageHeader title={isAdmin ? 'Transactions' : 'Sales'} subtitle={data ? `${data.total} transactions · ${ugx(data.revenue)} successful` : ''}>
        {data && data.rows.length > 0 && <button className="btn ghost" onClick={exportCsv}>Export CSV</button>}
      </PageHeader>
      <div className="filters">
        <input placeholder="Search reference, phone or code" value={f.search} onChange={set('search')} />
        <select value={f.status} onChange={set('status')}>
          <option value="">All statuses</option><option value="success">Successful</option><option value="pending">Pending</option><option value="failed">Failed</option>
        </select>
        <select value={f.method} onChange={set('method')}>
          <option value="">All methods</option><option value="mobile_money">Mobile Money</option><option value="voucher">Voucher</option><option value="cash">Cash</option>
        </select>
        {isAdmin && (
          <select value={f.vendor_id} onChange={set('vendor_id')}>
            <option value="">All vendors</option>
            {(vendors.data || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        )}
        <label className="inline">From <input type="date" value={f.from} onChange={set('from')} /></label>
        <label className="inline">To <input type="date" value={f.to} onChange={set('to')} /></label>
      </div>
      {!data ? <Loading error={error} /> : data.rows.length === 0 ? <Empty>No transactions match.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th><th>Reference</th><th>Method</th><th>Status</th><th className="num">Amount</th>
                <th className="num">Commission</th><th>Customer</th><th>Package</th><th>Site</th>{isAdmin && <th>Vendor</th>}<th>Access code</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((t) => (
                <tr key={t.id}>
                  <td className="nowrap">{dateTime(t.created_at)}</td>
                  <td className="mono small">{t.reference}</td>
                  <td><Method value={t.method} />{t.network && <span className="muted small"> · {t.network}</span>}</td>
                  <td>
                    <Badge value={t.status} />
                    {t.failure_reason && <div className="muted small">{t.failure_reason}</div>}
                    {isAdmin && t.status === 'pending' && <button className="link-btn" onClick={() => recheck(t.reference)}>Check again</button>}
                  </td>
                  <td className="num">{ugx(t.amount)}</td>
                  <td className="num">{ugx(t.vendor_commission)}</td>
                  <td>{t.phone ? `+${t.phone}` : '—'}</td>
                  <td>{t.package_name}</td>
                  <td>{t.site_name || '—'}</td>
                  {isAdmin && <td>{t.vendor_name || 'Jessix'}</td>}
                  <td className="mono">{t.access_code || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} pageSize={pageSize} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
