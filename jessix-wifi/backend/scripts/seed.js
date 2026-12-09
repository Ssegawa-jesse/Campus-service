/**
 * Create the first administrator and a starter set of packages.
 * Add --demo to also create a demo vendor and site.
 */
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const db = require('../src/db');

const STARTER_PACKAGES = [
  ['1 Hour', 'Quick browsing', 60, 500, 1, 1],
  ['3 Hours', 'Study session', 180, 1000, 1, 2],
  ['1 Day', 'Unlimited for 24 hours', 1440, 2000, 1, 3],
  ['1 Week', '7 days of WiFi', 10080, 10000, 2, 4],
  ['1 Month', '30 days of WiFi', 43200, 35000, 2, 5],
];

async function seed({ demo = false } = {}) {
  const admin = await db.one(`SELECT id FROM staff_users WHERE role = 'admin' LIMIT 1`);
  if (!admin) {
    await db.query(
      `INSERT INTO staff_users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      [config.admin.name, config.admin.email.toLowerCase(), await bcrypt.hash(config.admin.password, 10)],
    );
    console.log(`[seed] admin created: ${config.admin.email} (change the password after logging in)`);
  } else {
    console.log('[seed] an admin already exists, skipped');
  }

  const { count } = await db.one('SELECT COUNT(*)::int AS count FROM packages');
  if (!count) {
    for (const [name, description, minutes, price, devices, sort] of STARTER_PACKAGES) {
      await db.query(
        `INSERT INTO packages (name, description, duration_minutes, price, devices, sort_order) VALUES ($1, $2, $3, $4, $5, $6)`,
        [name, description, minutes, price, devices, sort],
      );
    }
    console.log(`[seed] ${STARTER_PACKAGES.length} starter packages created`);
  }

  if (demo && !(await db.one(`SELECT id FROM sites WHERE code = 'demo'`))) {
    const vendor = await db.one(
      `INSERT INTO vendors (name, business_name, phone, commission_rate) VALUES ('Demo Vendor', 'Demo Hotspot', '256772000001', 15) RETURNING id`,
    );
    await db.query(
      `INSERT INTO staff_users (name, email, password_hash, role, vendor_id) VALUES ('Demo Vendor', 'vendor@jessix.local', $1, 'vendor', $2)`,
      [await bcrypt.hash('Vendor123!', 10), vendor.id],
    );
    const nas = await db.one(
      `INSERT INTO nas (nasname, shortname, type, secret, description) VALUES ('127.0.0.1', 'demo', 'mikrotik', 'testing123', 'Demo site') RETURNING id`,
    );
    await db.query(
      `INSERT INTO sites (code, name, location, vendor_id, nas_id, router_ip) VALUES ('demo', 'Demo Hotspot', 'Kampala', $1, $2, '127.0.0.1')`,
      [vendor.id, nas.id],
    );
    console.log('[seed] demo vendor vendor@jessix.local / Vendor123! and site "demo" created');
  }
}

if (require.main === module) {
  seed({ demo: process.argv.includes('--demo') })
    .then(() => db.pool.end())
    .catch((err) => {
      console.error('[seed] failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seed };
