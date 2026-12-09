/**
 * Flutterwave Mobile Money Uganda (MTN and Airtel).
 * Docs: https://developer.flutterwave.com/docs/collecting-payments/mobile-money
 *
 * Flow: we POST a charge -> the customer gets a USSD prompt on their phone and enters
 * their PIN -> Flutterwave calls our webhook -> we verify the transaction with
 * Flutterwave's API before giving access (never trust the webhook body alone).
 */
const config = require('../../config');

async function flw(path, options = {}) {
  const { secretKey, baseUrl } = config.payments.flutterwave;
  if (!secretKey) throw new Error('FLW_SECRET_KEY is not set');
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 404) {
    throw new Error(body.message || `Flutterwave returned HTTP ${res.status}`);
  }
  return { status: res.status, body };
}

/** Turn a verified Flutterwave transaction into our outcome. */
function outcome(data, tx) {
  if (!data || data.tx_ref !== tx.reference) return null;
  if (data.status === 'successful') {
    if (data.currency !== 'UGX') return { status: 'failed', reason: `Wrong currency ${data.currency}` };
    return { status: 'success', providerRef: String(data.id), amountPaid: Number(data.amount) };
  }
  if (data.status === 'failed' || data.status === 'cancelled') {
    return { status: 'failed', reason: data.processor_response || 'Payment failed', providerRef: String(data.id) };
  }
  return null; // still pending
}

function createFlutterwave() {
  return {
    name: 'flutterwave',

    async charge(tx) {
      const { body } = await flw('/charges?type=mobile_money_uganda', {
        method: 'POST',
        body: JSON.stringify({
          tx_ref: tx.reference,
          amount: tx.amount,
          currency: 'UGX',
          email: config.payments.defaultEmail,
          phone_number: tx.phone,
          network: tx.network,
          fullname: tx.customer_name || 'Jessix WiFi customer',
          meta: { package_id: tx.package_id, site_id: tx.site_id },
        }),
      });
      if (body.status !== 'success') throw new Error(body.message || 'Could not start the payment');
      return {
        providerRef: body.data && body.data.id ? String(body.data.id) : null,
        message: body.meta?.authorization?.note || 'Check your phone and enter your Mobile Money PIN to pay.',
        redirect: body.meta?.authorization?.redirect || null,
      };
    },

    /** Ask Flutterwave what happened to a pending payment. */
    async check(tx) {
      const { status, body } = await flw(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(tx.reference)}`);
      if (status === 404) return null;
      return outcome(body.data, tx);
    },

    /** Webhook: check the secret hash, then re-verify by id with the API. */
    async verifyWebhook(headers, payload, findTx) {
      const expected = config.payments.flutterwave.webhookHash;
      if (!expected || headers['verif-hash'] !== expected) return { ok: false, reason: 'bad signature' };
      const data = payload && payload.data;
      if (!data || !data.id || !data.tx_ref) return { ok: false, reason: 'no data' };
      const tx = await findTx(data.tx_ref);
      if (!tx) return { ok: false, reason: 'unknown tx_ref' };
      const { body } = await flw(`/transactions/${encodeURIComponent(data.id)}/verify`);
      return { ok: true, tx, result: outcome(body.data, tx) };
    },
  };
}

module.exports = { createFlutterwave };
