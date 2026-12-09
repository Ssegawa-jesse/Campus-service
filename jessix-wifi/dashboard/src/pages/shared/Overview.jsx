import { Link } from 'react-router-dom';
import { useApi, ugx, Loading, PageHeader, Method } from '../../components/ui';
import StatTile from '../../components/StatTile';
import RevenueChart from '../../components/RevenueChart';

export default function Overview({ role }) {
  const { data, error } = useApi(`/${role}/stats`);
  if (!data) return <Loading error={error} />;
  const isAdmin = role === 'admin';
  return (
    <>
      <PageHeader title="Overview" subtitle={isAdmin ? 'All sites and vendors' : 'Your sites and sales'}>
        <Link className="btn primary" to={`/${role}/sell`}>＋ Cash sale</Link>
      </PageHeader>

      <div className="stats">
        <StatTile label="Revenue today" value={ugx(data.revenue_today)} sub={`${data.sales_today} sale${data.sales_today === 1 ? '' : 's'}`} />
        <StatTile label="Revenue this month" value={ugx(data.revenue_month)} sub={isAdmin ? `Vendor commission ${ugx(data.commission_month)}` : `Your commission ${ugx(data.commission_month)}`} />
        <StatTile label="Online now" value={data.online_now} sub={`${plural(data.active_subscriptions, 'active access code')}`} />
        {isAdmin ? (
          <StatTile label="Network" value={plural(data.sites, 'site')} sub={`${plural(data.vendors, 'vendor')} · ${plural(data.customers, 'customer')}`} />
        ) : (
          <StatTile
            label="Your balance"
            value={ugx(Math.abs(data.account.balance))}
            sub={data.account.balance > 0 ? 'Jessix owes you' : data.account.balance < 0 ? 'You owe Jessix' : 'Settled'}
          />
        )}
      </div>

      <RevenueChart data={data.daily} />

      <div className="grid-2">
        <div className="card">
          <h2>This month by payment method</h2>
          {data.by_method.length ? (
            <table className="table compact">
              <thead><tr><th>Method</th><th className="num">Sales</th><th className="num">Revenue</th></tr></thead>
              <tbody>
                {data.by_method.map((m) => (
                  <tr key={m.method}><td><Method value={m.method} /></td><td className="num">{m.sales}</td><td className="num">{ugx(m.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No sales yet this month.</p>}
        </div>
        <div className="card">
          <h2>Top packages this month</h2>
          {data.top_packages.length ? (
            <table className="table compact">
              <thead><tr><th>Package</th><th className="num">Sales</th><th className="num">Revenue</th></tr></thead>
              <tbody>
                {data.top_packages.map((p) => (
                  <tr key={p.name}><td>{p.name}</td><td className="num">{p.sales}</td><td className="num">{ugx(p.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted">No sales yet this month.</p>}
          <p className="muted small">{data.unused_vouchers} unused voucher{data.unused_vouchers === 1 ? '' : 's'} in circulation{isAdmin && data.pending_payments ? ` · ${data.pending_payments} payment(s) awaiting confirmation` : ''}.</p>
        </div>
      </div>
    </>
  );
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}
