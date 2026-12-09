/**
 * FreeRADIUS integration.
 *
 * FreeRADIUS reads users from the same PostgreSQL database (rlm_sql):
 *   radcheck  - what must match for the login to be accepted (password, expiry, device limit)
 *   radreply  - attributes sent back to the MikroTik router (speed limit, accounting interval)
 *   radacct   - sessions the routers report (start / interim / stop)
 *   nas       - the routers (RADIUS clients) allowed to talk to FreeRADIUS
 */
const { execFile } = require('child_process');
const db = require('../db');
const config = require('../config');
const { radiusDate } = require('../utils');

/**
 * Create or replace the RADIUS account for an access code.
 * The "expiration" module in FreeRADIUS rejects the login after Expiration and
 * sets Session-Timeout so MikroTik disconnects the user when time runs out.
 */
async function provisionUser(client, { username, password, expiresAt, devices = 1, rateLimit }) {
  await removeUser(client, username);
  const check = [
    ['Cleartext-Password', ':=', password],
    ['Expiration', ':=', radiusDate(expiresAt, config.timezone)],
    ['Simultaneous-Use', ':=', String(devices)],
  ];
  for (const [attr, op, value] of check) {
    await db.query(
      'INSERT INTO radcheck (username, attribute, op, value) VALUES ($1, $2, $3, $4)',
      [username, attr, op, value],
      client,
    );
  }
  const reply = [['Acct-Interim-Interval', ':=', String(config.acctInterimInterval)]];
  if (rateLimit) reply.push(['Mikrotik-Rate-Limit', ':=', rateLimit]);
  for (const [attr, op, value] of reply) {
    await db.query(
      'INSERT INTO radreply (username, attribute, op, value) VALUES ($1, $2, $3, $4)',
      [username, attr, op, value],
      client,
    );
  }
}

/** Block a user: any further login attempt is rejected. */
async function disableUser(client, username) {
  await removeUser(client, username);
  await db.query(
    "INSERT INTO radcheck (username, attribute, op, value) VALUES ($1, 'Auth-Type', ':=', 'Reject')",
    [username],
    client,
  );
}

async function removeUser(client, username) {
  await db.query('DELETE FROM radcheck WHERE username = $1', [username], client);
  await db.query('DELETE FROM radreply WHERE username = $1', [username], client);
}

/** Insert or update a router in the nas table. Returns the nas id. */
async function upsertNas(client, { nasId, ip, shortname, secret, description }) {
  if (nasId) {
    const row = await db.one(
      `UPDATE nas SET nasname = $2, shortname = $3, secret = COALESCE($4, secret), description = $5, type = 'mikrotik'
       WHERE id = $1 RETURNING id`,
      [nasId, ip, shortname, secret || null, description || null],
      client,
    );
    if (row) return row.id;
  }
  const row = await db.one(
    `INSERT INTO nas (nasname, shortname, type, secret, description)
     VALUES ($1, $2, 'mikrotik', $3, $4) RETURNING id`,
    [ip, shortname, secret, description || null],
    client,
  );
  return row.id;
}

/**
 * Sessions the routers report as still online.
 * filters: { nasIps: [...] } to restrict to some routers, { username }.
 */
async function activeSessions({ nasIps, username } = {}) {
  const where = ['a.acctstoptime IS NULL'];
  const params = [];
  if (nasIps) {
    params.push(nasIps);
    where.push(`host(a.nasipaddress) = ANY($${params.length})`);
  }
  if (username) {
    params.push(username);
    where.push(`a.username = $${params.length}`);
  }
  return db.many(
    `SELECT a.radacctid AS id, a.username, a.acctsessionid AS session_id,
            host(a.nasipaddress) AS nas_ip, host(a.framedipaddress) AS ip_address,
            a.callingstationid AS mac_address, a.acctstarttime AS started_at,
            a.acctupdatetime AS updated_at, a.acctsessiontime AS session_seconds,
            COALESCE(a.acctinputoctets, 0) AS bytes_in, COALESCE(a.acctoutputoctets, 0) AS bytes_out,
            s.name AS site_name, sub.expires_at, p.name AS package_name
       FROM radacct a
       LEFT JOIN sites s ON s.router_ip = host(a.nasipaddress)
       LEFT JOIN subscriptions sub ON sub.username = a.username
       LEFT JOIN packages p ON p.id = sub.package_id
      WHERE ${where.join(' AND ')}
      ORDER BY a.acctstarttime DESC NULLS LAST
      LIMIT 1000`,
    params,
  );
}

/**
 * Ask the router to disconnect a session right now (RFC 3576 Disconnect-Request).
 * Needs "radclient" (freeradius-utils) on this server and
 * "/radius incoming set accept=yes" on the MikroTik. Best effort: returns false on failure.
 */
function disconnectSession({ nasIp, secret, username, sessionId }) {
  return new Promise((resolve) => {
    const child = execFile(
      'radclient',
      ['-r', '1', '-t', '3', `${nasIp}:3799`, 'disconnect', secret],
      { timeout: 8000 },
      (err, stdout) => resolve(!err && /Disconnect-ACK/i.test(stdout)),
    );
    child.on('error', () => resolve(false));
    const clean = (v) => String(v).replace(/["\\\r\n]/g, '');
    child.stdin.end(`User-Name = "${clean(username)}"\nAcct-Session-Id = "${clean(sessionId)}"\n`);
  });
}

/** Disconnect every online session of a username (used when an admin disables a code). */
async function kickUser(username) {
  const sessions = await db.many(
    `SELECT host(a.nasipaddress) AS nas_ip, a.acctsessionid AS session_id, n.secret
       FROM radacct a JOIN nas n ON n.nasname = host(a.nasipaddress)
      WHERE a.username = $1 AND a.acctstoptime IS NULL`,
    [username],
  );
  let kicked = 0;
  for (const s of sessions) {
    if (await disconnectSession({ nasIp: s.nas_ip, secret: s.secret, username, sessionId: s.session_id })) kicked += 1;
  }
  return { sessions: sessions.length, kicked };
}

module.exports = { provisionUser, disableUser, removeUser, upsertNas, activeSessions, disconnectSession, kickUser };
