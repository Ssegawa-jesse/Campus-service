/** Background jobs: expire finished subscriptions and give up on unconfirmed payments. */
const billing = require('./services/billing');

function startJobs() {
  const run = async () => {
    try {
      const expired = await billing.expireSubscriptions();
      const failed = await billing.failStalePayments();
      if (expired || failed) console.log(`[jobs] expired ${expired} subscription(s), failed ${failed} stale payment(s)`);
    } catch (err) {
      console.error('[jobs]', err.message);
    }
  };
  run();
  const timer = setInterval(run, 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { startJobs };
