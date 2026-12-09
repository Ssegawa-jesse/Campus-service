/** Sends the access code to the customer's phone. */
const config = require('../config');

async function send(phone, message) {
  if (config.sms.provider === 'africastalking') {
    const body = new URLSearchParams({ username: config.sms.atUsername, to: `+${phone}`, message });
    if (config.sms.atSenderId) body.set('from', config.sms.atSenderId);
    const host = config.sms.atUsername === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
    const res = await fetch(`https://${host}/version1/messaging`, {
      method: 'POST',
      headers: {
        apiKey: config.sms.atApiKey,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!res.ok) throw new Error(`Africa's Talking returned ${res.status}`);
    return true;
  }
  if (config.env !== 'test') console.log(`[sms] to +${phone}: ${message}`);
  return true;
}

module.exports = { send };
