/**
 * Test payment provider: no real money moves.
 * The payment is approved SIMULATOR_DELAY_SECONDS after it starts,
 * except phone numbers ending in 000, which are declined (to test failures).
 */
const config = require('../../config');

function createSimulator({ onSuccess, onFailure }) {
  return {
    name: 'simulator',
    async charge(tx) {
      const delay = Math.max(0, config.payments.simulatorDelaySeconds) * 1000;
      const timer = setTimeout(() => {
        const job = tx.phone.endsWith('000')
          ? onFailure(tx.reference, 'Declined by customer (simulated)', `SIM-${tx.id}`)
          : onSuccess(tx.reference, { providerRef: `SIM-${tx.id}`, amountPaid: tx.amount });
        job.catch((err) => console.error('[simulator]', err.message));
      }, delay);
      timer.unref();
      return {
        providerRef: `SIM-${tx.id}`,
        message: 'Test mode: approve the payment prompt on your phone (approved automatically).',
      };
    },
    // Nothing to ask: the timer above settles the payment.
    async check() {
      return null;
    },
  };
}

module.exports = { createSimulator };
