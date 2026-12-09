/**
 * Billing: turning a sale (mobile money, voucher or cash) into internet access.
 *
 * Every successful sale creates exactly one subscription with an access code.
 * The access code is both the RADIUS username and password, so the customer
 * only has one thing to type (or the portal logs them in automatically).
 */
const db = require('../db');
const radius = require('./radius');
const sms = require('./sms');
const { HttpError, randomCode, reference, formatDuration } = require('../utils');

async function getOrCreateCustomer(client, phone, name) {
  if (!phone) return null;
  return db.one(
    `INSERT INTO customers (phone, name) VALUES ($1, $2)
     ON CONFLICT (phone) DO UPDATE SET name = COALESCE(EXCLUDED.name, customers.name)
     RETURNING *`,
    [phone, name || null],
    client,
  );
}

function commissionFor(vendor, amount) {
  if (!vendor) return 0;
  return Math.round((amount * Number(vendor.commission_rate)) / 100);
}

async function uniqueAccessCode(client) {
  for (let i = 0; i < 10; i += 1) {
    const code = randomCode(8);
    const taken = await db.one(
      `SELECT 1 FROM subscriptions WHERE username = $1
       UNION ALL SELECT 1 FROM vouchers WHERE code = $1
       UNION ALL SELECT 1 FROM radcheck WHERE username = $1 LIMIT 1`,
      [code],
      client,
    );
    if (!taken) return code;
  }
  throw new Error('Could not generate a unique access code');
}

/** Create the subscription and the matching FreeRADIUS account. */
async function createAccess(client, { pkg, customerId, siteId, vendorId, source, mac, code }) {
  const username = code || (await uniqueAccessCode(client));
  const expiresAt = new Date(Date.now() + pkg.duration_minutes * 60 * 1000);
  const sub = await db.one(
    `INSERT INTO subscriptions (customer_id, package_id, site_id, vendor_id, username, password, source, mac_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8) RETURNING *`,
    [customerId || null, pkg.id, siteId || null, vendorId || null, username, source, mac || null, expiresAt],
    client,
  );
  await radius.provisionUser(client, {
    username,
    password: username,
    expiresAt,
    devices: pkg.devices,
    rateLimit: pkg.rate_limit,
  });
  return sub;
}

function accessView(sub, pkg) {
  return {
    code: sub.username,
    username: sub.username,
    password: sub.password,
    package: pkg ? pkg.name : undefined,
    expires_at: sub.expires_at,
  };
}

async function loadPackage(client, packageId, { activeOnly = true } = {}) {
  const pkg = await db.one('SELECT * FROM packages WHERE id = $1', [packageId], client);
  if (!pkg || (activeOnly && !pkg.active)) throw new HttpError(404, 'Package not found');
  return pkg;
}

async function notifyCustomer(phone, sub, pkg) {
  if (!phone) return;
  const until = new Date(sub.expires_at).toLocaleString('en-GB', { timeZone: require('../config').timezone });
  await sms
    .send(phone, `Jessix WiFi: your ${pkg.name} access code is ${sub.username}. Valid until ${until}.`)
    .catch((err) => console.error('[sms] failed:', err.message));
}

// ---------------------------------------------------------------- Mobile Money

/** Start a mobile money purchase from the customer portal. Returns the pending transaction. */
async function startMobileMoneyPurchase({ phone, network, packageId, site, mac, provider }) {
  return db.transaction(async (client) => {
    const pkg = await loadPackage(client, packageId);
    const customer = await getOrCreateCustomer(client, phone);
    const vendor = site && site.vendor_id
      ? await db.one('SELECT * FROM vendors WHERE id = $1', [site.vendor_id], client)
      : null;
    return db.one(
      `INSERT INTO transactions (reference, method, status, amount, vendor_commission, customer_id, phone, network,
                                 package_id, site_id, vendor_id, provider, mac_address)
       VALUES ($1, 'mobile_money', 'pending', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        reference('MM'),
        pkg.price,
        commissionFor(vendor, pkg.price),
        customer.id,
        phone,
        network,
        pkg.id,
        site ? site.id : null,
        vendor ? vendor.id : null,
        provider,
        mac || null,
      ],
      client,
    );
  });
}

/**
 * Mark a pending payment as paid and give the customer access.
 * Safe to call more than once (webhook + polling): only the first call creates access.
 */
async function completePayment(ref, { providerRef, amountPaid } = {}) {
  const result = await db.transaction(async (client) => {
    const tx = await db.one('SELECT * FROM transactions WHERE reference = $1 FOR UPDATE', [ref], client);
    if (!tx) throw new HttpError(404, 'Transaction not found');
    if (tx.status !== 'pending') return { tx, created: false };
    if (amountPaid !== undefined && Number(amountPaid) < tx.amount) {
      const failed = await db.one(
        `UPDATE transactions SET status = 'failed', failure_reason = $2, provider_ref = COALESCE($3, provider_ref), completed_at = now()
         WHERE id = $1 RETURNING *`,
        [tx.id, `Paid ${amountPaid}, expected ${tx.amount}`, providerRef || null],
        client,
      );
      return { tx: failed, created: false };
    }
    const pkg = await loadPackage(client, tx.package_id, { activeOnly: false });
    const sub = await createAccess(client, {
      pkg,
      customerId: tx.customer_id,
      siteId: tx.site_id,
      vendorId: tx.vendor_id,
      source: 'mobile_money',
      mac: tx.mac_address,
    });
    const updated = await db.one(
      `UPDATE transactions SET status = 'success', subscription_id = $2, provider_ref = COALESCE($3, provider_ref), completed_at = now()
       WHERE id = $1 RETURNING *`,
      [tx.id, sub.id, providerRef || null],
      client,
    );
    return { tx: updated, created: true, sub, pkg };
  });
  if (result.created) await notifyCustomer(result.tx.phone, result.sub, result.pkg);
  return result.tx;
}

async function failPayment(ref, reason, providerRef) {
  return db.one(
    `UPDATE transactions SET status = 'failed', failure_reason = $2, provider_ref = COALESCE($3, provider_ref), completed_at = now()
     WHERE reference = $1 AND status = 'pending' RETURNING *`,
    [ref, reason || 'Payment failed', providerRef || null],
  );
}

// ---------------------------------------------------------------- Vouchers

async function generateVouchers({ vendorId, packageId, quantity, note, staffId }) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    throw new HttpError(400, 'Quantity must be between 1 and 500');
  }
  return db.transaction(async (client) => {
    const pkg = await loadPackage(client, packageId);
    const batch = await db.one(
      `INSERT INTO voucher_batches (vendor_id, package_id, quantity, note, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [vendorId || null, pkg.id, quantity, note || null, staffId || null],
      client,
    );
    const vouchers = [];
    for (let i = 0; i < quantity; i += 1) {
      const code = await uniqueAccessCode(client);
      vouchers.push(
        await db.one(
          `INSERT INTO vouchers (code, batch_id, package_id, vendor_id, price)
           VALUES ($1, $2, $3, $4, $5) RETURNING *`,
          [code, batch.id, pkg.id, vendorId || null, pkg.price],
          client,
        ),
      );
    }
    return { batch, package: pkg, vouchers };
  });
}

/** Customer types a voucher code on the portal: activate it and return the login. */
async function redeemVoucher({ code, site, mac, phone }) {
  const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) throw new HttpError(400, 'Enter your voucher code');
  const result = await db.transaction(async (client) => {
    const voucher = await db.one('SELECT * FROM vouchers WHERE code = $1 FOR UPDATE', [clean], client);
    if (!voucher) throw new HttpError(404, 'Voucher code not found. Check the code and try again.');
    if (voucher.status === 'void') throw new HttpError(410, 'This voucher has been cancelled.');
    if (voucher.status === 'used') {
      const sub = await db.one('SELECT * FROM subscriptions WHERE id = $1', [voucher.subscription_id], client);
      if (sub && sub.status === 'active' && new Date(sub.expires_at) > new Date()) {
        return { sub, pkg: await loadPackage(client, sub.package_id, { activeOnly: false }), reused: true };
      }
      throw new HttpError(410, 'This voucher has already been used and has expired.');
    }
    const pkg = await loadPackage(client, voucher.package_id, { activeOnly: false });
    const vendor = voucher.vendor_id
      ? await db.one('SELECT * FROM vendors WHERE id = $1', [voucher.vendor_id], client)
      : null;
    const customer = await getOrCreateCustomer(client, phone);
    const sub = await createAccess(client, {
      pkg,
      customerId: customer ? customer.id : null,
      siteId: site ? site.id : null,
      vendorId: voucher.vendor_id,
      source: 'voucher',
      mac,
      code: voucher.code,
    });
    await db.query(
      `UPDATE vouchers SET status = 'used', used_at = now(), subscription_id = $2 WHERE id = $1`,
      [voucher.id, sub.id],
      client,
    );
    await db.query(
      `INSERT INTO transactions (reference, method, status, amount, vendor_commission, customer_id, phone, package_id,
                                 site_id, vendor_id, subscription_id, voucher_id, mac_address, completed_at)
       VALUES ($1, 'voucher', 'success', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now())`,
      [
        reference('VC'),
        voucher.price,
        commissionFor(vendor, voucher.price),
        customer ? customer.id : null,
        phone || null,
        pkg.id,
        site ? site.id : null,
        voucher.vendor_id,
        sub.id,
        voucher.id,
        mac || null,
      ],
      client,
    );
    return { sub, pkg, reused: false };
  });
  return { ...accessView(result.sub, result.pkg), reused: result.reused };
}

// ---------------------------------------------------------------- Cash

/** A vendor (or admin) took cash and activates a customer straight away. */
async function recordCashSale({ vendorId, siteId, packageId, phone, name, staffId }) {
  const result = await db.transaction(async (client) => {
    const pkg = await loadPackage(client, packageId);
    const vendor = vendorId ? await db.one('SELECT * FROM vendors WHERE id = $1', [vendorId], client) : null;
    if (vendorId && !vendor) throw new HttpError(404, 'Vendor not found');
    if (siteId) {
      const site = await db.one('SELECT * FROM sites WHERE id = $1', [siteId], client);
      if (!site) throw new HttpError(404, 'Site not found');
      if (vendorId && site.vendor_id !== vendorId) throw new HttpError(403, 'That site does not belong to you');
    }
    const customer = await getOrCreateCustomer(client, phone, name);
    const sub = await createAccess(client, {
      pkg,
      customerId: customer ? customer.id : null,
      siteId,
      vendorId,
      source: 'cash',
    });
    const tx = await db.one(
      `INSERT INTO transactions (reference, method, status, amount, vendor_commission, customer_id, phone, package_id,
                                 site_id, vendor_id, subscription_id, recorded_by, completed_at)
       VALUES ($1, 'cash', 'success', $2, $3, $4, $5, $6, $7, $8, $9, $10, now()) RETURNING *`,
      [
        reference('CS'),
        pkg.price,
        commissionFor(vendor, pkg.price),
        customer ? customer.id : null,
        phone || null,
        pkg.id,
        siteId || null,
        vendorId || null,
        sub.id,
        staffId || null,
      ],
      client,
    );
    return { sub, pkg, tx };
  });
  await notifyCustomer(phone, result.sub, result.pkg);
  return { ...accessView(result.sub, result.pkg), reference: result.tx.reference, amount: result.tx.amount };
}

// ---------------------------------------------------------------- Subscriptions

async function disableSubscription(id) {
  const sub = await db.transaction(async (client) => {
    const s = await db.one(
      `UPDATE subscriptions SET status = 'disabled' WHERE id = $1 RETURNING *`,
      [id],
      client,
    );
    if (!s) throw new HttpError(404, 'Subscription not found');
    await radius.disableUser(client, s.username);
    return s;
  });
  const kick = await radius.kickUser(sub.username).catch(() => ({ sessions: 0, kicked: 0 }));
  return { subscription: sub, ...kick };
}

/** Mark finished subscriptions as expired and tidy up RADIUS rows a week after expiry. */
async function expireSubscriptions() {
  const { rowCount } = await db.query(
    `UPDATE subscriptions SET status = 'expired' WHERE status = 'active' AND expires_at <= now()`,
  );
  await db.query(
    `DELETE FROM radcheck WHERE username IN (
       SELECT username FROM subscriptions WHERE status IN ('expired', 'disabled') AND expires_at < now() - interval '7 days')`,
  );
  await db.query(
    `DELETE FROM radreply WHERE username IN (
       SELECT username FROM subscriptions WHERE status IN ('expired', 'disabled') AND expires_at < now() - interval '7 days')`,
  );
  return rowCount;
}

/** Mobile money payments nobody confirmed within 30 minutes are marked failed. */
async function failStalePayments() {
  const { rowCount } = await db.query(
    `UPDATE transactions SET status = 'failed', failure_reason = 'Payment was not confirmed in time', completed_at = now()
     WHERE status = 'pending' AND method = 'mobile_money' AND created_at < now() - interval '30 minutes'`,
  );
  return rowCount;
}

// ---------------------------------------------------------------- Vendor money

/**
 * What Jessix and a vendor owe each other.
 *   Mobile money: Jessix received the money  -> Jessix owes the vendor their commission.
 *   Cash/voucher: the vendor received it      -> vendor owes Jessix (amount - commission).
 * balance > 0 means Jessix owes the vendor; balance < 0 means the vendor owes Jessix.
 */
async function vendorBalance(vendorId) {
  const row = await db.one(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE status = 'success'), 0) AS total_sales,
       COALESCE(SUM(vendor_commission) FILTER (WHERE status = 'success'), 0) AS total_commission,
       COALESCE(SUM(vendor_commission) FILTER (WHERE status = 'success' AND method = 'mobile_money'), 0) AS mm_commission,
       COALESCE(SUM(amount - vendor_commission) FILTER (WHERE status = 'success' AND method IN ('cash', 'voucher')), 0) AS cash_due
     FROM transactions WHERE vendor_id = $1`,
    [vendorId],
  );
  const st = await db.one(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'payout'), 0) AS payouts,
            COALESCE(SUM(amount) FILTER (WHERE type = 'remittance'), 0) AS remittances
       FROM settlements WHERE vendor_id = $1`,
    [vendorId],
  );
  const balance = row.mm_commission - row.cash_due - st.payouts + st.remittances;
  return {
    total_sales: row.total_sales,
    total_commission: row.total_commission,
    mobile_money_commission: row.mm_commission,
    cash_and_voucher_due_to_jessix: row.cash_due,
    payouts_received: st.payouts,
    remittances_made: st.remittances,
    balance,
    summary:
      balance > 0
        ? `Jessix owes the vendor UGX ${balance.toLocaleString('en-US')}`
        : balance < 0
          ? `Vendor owes Jessix UGX ${(-balance).toLocaleString('en-US')}`
          : 'Settled',
  };
}

module.exports = {
  getOrCreateCustomer,
  commissionFor,
  createAccess,
  accessView,
  startMobileMoneyPurchase,
  completePayment,
  failPayment,
  generateVouchers,
  redeemVoucher,
  recordCashSale,
  disableSubscription,
  expireSubscriptions,
  failStalePayments,
  vendorBalance,
  formatDuration,
};
