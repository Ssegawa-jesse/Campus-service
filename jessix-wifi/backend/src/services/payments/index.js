/** Picks the mobile money provider set in PAYMENT_PROVIDER. */
const config = require('../../config');
const billing = require('../billing');
const { createSimulator } = require('./simulator');
const { createFlutterwave } = require('./flutterwave');

let provider;

function getProvider() {
  if (!provider) {
    if (config.payments.provider === 'flutterwave') provider = createFlutterwave();
    else if (config.payments.provider === 'simulator') {
      provider = createSimulator({ onSuccess: billing.completePayment, onFailure: billing.failPayment });
    } else throw new Error(`Unknown PAYMENT_PROVIDER "${config.payments.provider}"`);
  }
  return provider;
}

/** Apply a provider outcome ({status, providerRef, amountPaid, reason}) to a transaction. */
async function applyOutcome(tx, result) {
  if (!result) return tx;
  if (result.status === 'success') {
    return billing.completePayment(tx.reference, { providerRef: result.providerRef, amountPaid: result.amountPaid });
  }
  if (result.status === 'failed') {
    return (await billing.failPayment(tx.reference, result.reason, result.providerRef)) || tx;
  }
  return tx;
}

module.exports = { getProvider, applyOutcome };
