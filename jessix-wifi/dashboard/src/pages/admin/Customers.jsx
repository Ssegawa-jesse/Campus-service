import { useState } from 'react';
import { Link } from 'react-router-dom';
import { qs } from '../../api';
import { useApi, ugx, dateTime, Badge, Loading, PageHeader, Pagination, Empty } from '../../components/ui';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error } = useApi(`/admin/customers${qs({ search, page, pageSize: 50 })}`);
  return (
    <>
      <PageHeader title="Customers" subtitle={data ? `${data.total} customers` : ''} />
      <div className="filters">
        <input placeholder="Search phone or name" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
      </div>
      {!data ? <Loading error={error} /> : data.rows.length === 0 ? <Empty>No customers found.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Phone</th><th>Name</th><th>Status</th><th className="num">Purchases</th><th className="num">Total spent</th><th>Last purchase</th><th>Customer since</th><th></th></tr></thead>
            <tbody>
              {data.rows.map((c) => (
                <tr key={c.id}>
                  <td className="mono">+{c.phone}</td>
                  <td>{c.name || '—'}</td>
                  <td>{c.has_active ? <Badge value="active" /> : <span className="muted">No active code</span>}</td>
                  <td className="num">{c.purchases}</td>
                  <td className="num">{ugx(c.total_spent)}</td>
                  <td className="nowrap">{dateTime(c.last_purchase_at)}</td>
                  <td className="nowrap">{dateTime(c.created_at)}</td>
                  <td><Link className="link-btn" to={`/admin/transactions?search=${c.phone}`}>History</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={page} pageSize={50} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
