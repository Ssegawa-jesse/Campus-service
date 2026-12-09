/**
 * Read-only queries shared by the admin and vendor dashboards.
 * Every function takes an optional vendorId: when given, results are limited to that vendor.
 */
const db = require('../db');
const config = require('../config');
const radius = require('./radius');

function scope(vendorId, column, params) {
  if (!vendorId) return '';
  params.push(vendorId);
  return ` AND ${column} = $${params.length}`;
}

async function dashboardStats(vendorId) {
  const tz = config.timezone;
  const p1 = [tz];
  const totals = await db.one(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE (completed_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date), 0) AS revenue_today,
       COALESCE(SUM(amount) FILTER (WHERE date_trunc('month', completed_at AT TIME ZONE $1) = date_trunc('month', now() AT TIME ZONE $1)), 0) AS revenue_month,
       COALESCE(SUM(amount), 0) AS revenue_all_time,
       COALESCE(SUM(vendor_commission) FILTER (WHERE date_trunc('month', completed_at AT TIME ZONE $1) = date_trunc('month', now() AT TIME ZONE $1)), 0) AS commission_month,
       COUNT(*) FILTER (WHERE (completed_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date) AS sales_today
     FROM transactions WHERE status = 'success'${scope(vendorId, 'vendor_id', p1)}`,
    p1,
  );

  const p2 = [tz];
  const daily = await db.many(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day,
            COALESCE(SUM(t.amount), 0) AS revenue, COUNT(t.id) AS sales
       FROM generate_series((now() AT TIME ZONE $1)::date - 13, (now() AT TIME ZONE $1)::date, interval '1 day') d
       LEFT JOIN transactions t ON t.status = 'success'
            AND (t.completed_at AT TIME ZONE $1)::date = d::date${scope(vendorId, 't.vendor_id', p2)}
      GROUP BY d ORDER BY d`,
    p2,
  );

  const p3 = [tz];
  const byMethod = await db.many(
    `SELECT method, COUNT(*) AS sales, COALESCE(SUM(amount), 0) AS revenue
       FROM transactions
      WHERE status = 'success'
        AND date_trunc('month', completed_at AT TIME ZONE $1) = date_trunc('month', now() AT TIME ZONE $1)${scope(vendorId, 'vendor_id', p3)}
      GROUP BY method ORDER BY revenue DESC`,
    p3,
  );

  const p4 = [tz];
  const topPackages = await db.many(
    `SELECT p.name, COUNT(*) AS sales, COALESCE(SUM(t.amount), 0) AS revenue
       FROM transactions t JOIN packages p ON p.id = t.package_id
      WHERE t.status = 'success'
        AND date_trunc('month', t.completed_at AT TIME ZONE $1) = date_trunc('month', now() AT TIME ZONE $1)${scope(vendorId, 't.vendor_id', p4)}
      GROUP BY p.name ORDER BY revenue DESC LIMIT 5`,
    p4,
  );

  const p5 = [];
  const subs = await db.one(
    `SELECT COUNT(*) FILTER (WHERE status = 'active' AND expires_at > now()) AS active_subscriptions
       FROM subscriptions WHERE true${scope(vendorId, 'vendor_id', p5)}`,
    p5,
  );

  const p6 = [];
  const vouchers = await db.one(
    `SELECT COUNT(*) FILTER (WHERE status = 'unused') AS unused_vouchers FROM vouchers WHERE true${scope(vendorId, 'vendor_id', p6)}`,
    p6,
  );

  const online = (await onlineSessions(vendorId)).length;

  const out = {
    ...totals,
    sales_today: Number(totals.sales_today),
    active_subscriptions: Number(subs.active_subscriptions),
    unused_vouchers: Number(vouchers.unused_vouchers),
    online_now: online,
    daily: daily.map((d) => ({ ...d, sales: Number(d.sales) })),
    by_method: byMethod.map((m) => ({ ...m, sales: Number(m.sales) })),
    top_packages: topPackages.map((m) => ({ ...m, sales: Number(m.sales) })),
  };
  if (!vendorId) {
    const counts = await db.one(
      `SELECT (SELECT COUNT(*) FROM vendors WHERE status = 'active') AS vendors,
              (SELECT COUNT(*) FROM sites WHERE status = 'active') AS sites,
              (SELECT COUNT(*) FROM customers) AS customers,
              (SELECT COUNT(*) FROM transactions WHERE status = 'pending') AS pending_payments`,
    );
    for (const k of Object.keys(counts)) out[k] = Number(counts[k]);
  }
  return out;
}

async function onlineSessions(vendorId) {
  if (!vendorId) return radius.activeSessions();
  const sites = await db.many('SELECT router_ip FROM sites WHERE vendor_id = $1', [vendorId]);
  if (!sites.length) return [];
  return radius.activeSessions({ nasIps: sites.map((s) => s.router_ip) });
}

async function listTransactions(q, vendorId, { limit, offset }) {
  const params = [];
  const where = ['true'];
  if (vendorId) {
    params.push(vendorId);
    where.push(`t.vendor_id = $${params.length}`);
  }
  for (const [key, col] of [
    ['status', 't.status'],
    ['method', 't.method'],
    ['vendor_id', 't.vendor_id'],
    ['site_id', 't.site_id'],
  ]) {
    if (q[key]) {
      params.push(q[key]);
      where.push(`${col} = $${params.length}`);
    }
  }
  if (q.from) {
    params.push(q.from);
    where.push(`t.created_at >= $${params.length}::date`);
  }
  if (q.to) {
    params.push(q.to);
    where.push(`t.created_at < $${params.length}::date + 1`);
  }
  if (q.search) {
    params.push(`%${q.search}%`);
    where.push(`(t.reference ILIKE $${params.length} OR t.phone ILIKE $${params.length} OR sub.username ILIKE $${params.length})`);
  }
  const whereSql = where.join(' AND ');
  const total = await db.one(
    `SELECT COUNT(*) AS count, COALESCE(SUM(t.amount) FILTER (WHERE t.status = 'success'), 0) AS revenue
       FROM transactions t LEFT JOIN subscriptions sub ON sub.id = t.subscription_id WHERE ${whereSql}`,
    params,
  );
  params.push(limit, offset);
  const rows = await db.many(
    `SELECT t.id, t.reference, t.method, t.status, t.amount, t.vendor_commission, t.phone, t.network,
            t.provider, t.provider_ref, t.failure_reason, t.created_at, t.completed_at,
            p.name AS package_name, s.name AS site_name, v.name AS vendor_name, sub.username AS access_code,
            u.name AS recorded_by_name
       FROM transactions t
       JOIN packages p ON p.id = t.package_id
       LEFT JOIN sites s ON s.id = t.site_id
       LEFT JOIN vendors v ON v.id = t.vendor_id
       LEFT JOIN subscriptions sub ON sub.id = t.subscription_id
       LEFT JOIN staff_users u ON u.id = t.recorded_by
      WHERE ${whereSql}
      ORDER BY t.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { total: Number(total.count), revenue: total.revenue, rows };
}

async function listSubscriptions(q, vendorId, { limit, offset }) {
  const params = [];
  const where = ['true'];
  if (vendorId) {
    params.push(vendorId);
    where.push(`s.vendor_id = $${params.length}`);
  }
  if (q.status === 'active') where.push(`s.status = 'active' AND s.expires_at > now()`);
  else if (q.status === 'expired') where.push(`(s.status = 'expired' OR (s.status = 'active' AND s.expires_at <= now()))`);
  else if (q.status) {
    params.push(q.status);
    where.push(`s.status = $${params.length}`);
  }
  if (q.customer_id) {
    params.push(q.customer_id);
    where.push(`s.customer_id = $${params.length}`);
  }
  if (q.search) {
    params.push(`%${q.search}%`);
    where.push(`(s.username ILIKE $${params.length} OR c.phone ILIKE $${params.length})`);
  }
  const whereSql = where.join(' AND ');
  const total = await db.one(
    `SELECT COUNT(*) AS count FROM subscriptions s LEFT JOIN customers c ON c.id = s.customer_id WHERE ${whereSql}`,
    params,
  );
  params.push(limit, offset);
  const rows = await db.many(
    `SELECT s.id, s.username AS access_code, s.source, s.activated_at, s.expires_at, s.mac_address,
            CASE WHEN s.status = 'active' AND s.expires_at <= now() THEN 'expired' ELSE s.status END AS status,
            p.name AS package_name, c.phone, c.name AS customer_name, si.name AS site_name, v.name AS vendor_name,
            EXISTS (SELECT 1 FROM radacct a WHERE a.username = s.username AND a.acctstoptime IS NULL) AS online
       FROM subscriptions s
       JOIN packages p ON p.id = s.package_id
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN sites si ON si.id = s.site_id
       LEFT JOIN vendors v ON v.id = s.vendor_id
      WHERE ${whereSql}
      ORDER BY s.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { total: Number(total.count), rows };
}

async function listVouchers(q, vendorId, { limit, offset }) {
  const params = [];
  const where = ['true'];
  if (vendorId) {
    params.push(vendorId);
    where.push(`vo.vendor_id = $${params.length}`);
  }
  for (const [key, col] of [
    ['status', 'vo.status'],
    ['batch_id', 'vo.batch_id'],
    ['vendor_id', 'vo.vendor_id'],
    ['package_id', 'vo.package_id'],
  ]) {
    if (q[key]) {
      params.push(q[key]);
      where.push(`${col} = $${params.length}`);
    }
  }
  if (q.search) {
    params.push(`%${String(q.search).toUpperCase()}%`);
    where.push(`vo.code LIKE $${params.length}`);
  }
  const whereSql = where.join(' AND ');
  const total = await db.one(`SELECT COUNT(*) AS count FROM vouchers vo WHERE ${whereSql}`, params);
  params.push(limit, offset);
  const rows = await db.many(
    `SELECT vo.id, vo.code, vo.status, vo.price, vo.batch_id, vo.used_at, vo.created_at,
            p.name AS package_name, p.duration_minutes, v.name AS vendor_name
       FROM vouchers vo
       JOIN packages p ON p.id = vo.package_id
       LEFT JOIN vendors v ON v.id = vo.vendor_id
      WHERE ${whereSql}
      ORDER BY vo.created_at DESC, vo.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { total: Number(total.count), rows };
}

async function listSettlements(vendorId) {
  const params = [];
  return db.many(
    `SELECT st.*, v.name AS vendor_name, u.name AS recorded_by_name
       FROM settlements st JOIN vendors v ON v.id = st.vendor_id
       LEFT JOIN staff_users u ON u.id = st.recorded_by
      WHERE true${scope(vendorId, 'st.vendor_id', params)}
      ORDER BY st.created_at DESC LIMIT 500`,
    params,
  );
}

module.exports = { dashboardStats, onlineSessions, listTransactions, listSubscriptions, listVouchers, listSettlements };
