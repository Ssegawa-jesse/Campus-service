'use strict';
// Reset admin passwords without losing any data.
//   npm run reset-password                      -> every administrator gets ADMIN_PASSWORD from .env
//   npm run reset-password -- you@example.com   -> only that account gets ADMIN_PASSWORD
//   npm run reset-password -- you@example.com NewPassword123  -> that account gets the given password
// On Windows PowerShell use "npm.cmd" instead of "npm".
const bcrypt = require('bcryptjs');
const { db, initDb } = require('./db');

async function main() {
  const [email, given] = process.argv.slice(2);
  const password = given || process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('Set ADMIN_PASSWORD in the .env file, or type a password after the email.');
  if (password.length < 10) throw new Error('The password must be at least 10 characters.');

  await initDb();
  const accounts = email
    ? [await db.findOne('admins', { email: email.trim().toLowerCase() })].filter(Boolean)
    : (await db.all('admins')).filter((a) => a.role === 'admin');
  if (!accounts.length) throw new Error(email ? `No account found for ${email}.` : 'No administrator accounts found.');

  const hash = await bcrypt.hash(password, 10);
  for (const a of accounts) {
    await db.update('admins', a.id, { password_hash: hash, status: 'approved', updated_at: new Date().toISOString() });
    console.log(`Password reset for ${a.email}`);
  }
  console.log('Done. Restart the website if it is running, then log in with the new password.');
}

main().then(() => setTimeout(() => process.exit(0), 300)).catch((err) => {
  console.error(`Could not reset the password: ${err.message}`);
  process.exit(1);
});
