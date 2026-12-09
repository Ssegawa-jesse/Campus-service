import { useApi, ugx, dateTime, Badge, Loading, PageHeader, Empty } from '../../components/ui';
import StatTile from '../../components/StatTile';

export default function Account() {
  const { data, error } = useApi('/vendor/account');
  if (!data) return <Loading error={error} />;
  const a = data.account;
  return (
    <>
      <PageHeader title="My earnings" subtitle="Your commission and what you and Jessix owe each other" />
      <div className="stats">
        <StatTile label="Total sales" value={ugx(a.total_sales)} />
        <StatTile label="Commission earned" value={ugx(a.total_commission)} />
        <StatTile label="Balance" value={ugx(Math.abs(a.balance))} sub={a.balance > 0 ? 'Jessix owes you' : a.balance < 0 ? 'You owe Jessix' : 'Settled'} />
      </div>
      <div className="card">
        <h2>How it adds up</h2>
        <table className="table compact">
          <tbody>
            <tr><td>Commission on Mobile Money sales (Jessix owes you)</td><td className="num">+ {ugx(a.mobile_money_commission)}</td></tr>
            <tr><td>Cash and voucher sales after your commission (you owe Jessix)</td><td className="num">− {ugx(a.cash_and_voucher_due_to_jessix)}</td></tr>
            <tr><td>Payouts you received from Jessix</td><td className="num">− {ugx(a.payouts_received)}</td></tr>
            <tr><td>Money you handed to Jessix</td><td className="num">+ {ugx(a.remittances_made)}</td></tr>
            <tr className="total"><td>{a.summary}</td><td className="num">{ugx(a.balance)}</td></tr>
          </tbody>
        </table>
      </div>
      <h2 className="section-title">Settlement history</h2>
      {data.settlements.length === 0 ? <Empty>No settlements yet.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead><tr><th>Date</th><th>Type</th><th className="num">Amount</th><th>Note</th></tr></thead>
            <tbody>
              {data.settlements.map((s) => (
                <tr key={s.id}><td>{dateTime(s.created_at)}</td><td><Badge value={s.type} /></td><td className="num">{ugx(s.amount)}</td><td>{s.note || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
