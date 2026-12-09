/** Webhooks from payment providers. */
const express = require('express');
const db = require('../db');
const payments = require('../services/payments');

const router = express.Router();

router.post('/flutterwave/webhook', async (req, res) => {
  const provider = payments.getProvider();
  if (provider.name !== 'flutterwave') return res.status(404).json({ error: 'Flutterwave is not enabled' });
  const check = await provider.verifyWebhook(req.headers, req.body, (ref) =>
    db.one(`SELECT * FROM transactions WHERE reference = $1 AND method = 'mobile_money'`, [ref]),
  );
  if (!check.ok) {
    console.warn('[webhook] rejected:', check.reason);
    // 401 for a bad signature; 200 for anything else so Flutterwave stops retrying.
    return res.status(check.reason === 'bad signature' ? 401 : 200).json({ ok: false });
  }
  await payments.applyOutcome(check.tx, check.result);
  res.json({ ok: true });
});

module.exports = router;
