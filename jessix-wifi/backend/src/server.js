const config = require('./config');
const { createApp } = require('./app');
const { startJobs } = require('./jobs');

const app = createApp();
app.listen(config.port, () => {
  console.log(`Jessix WiFi API running on ${config.publicUrl}`);
  console.log(`  Customer portal : ${config.publicUrl}/portal/`);
  console.log(`  Dashboard       : ${config.publicUrl}/dashboard/ (after building /dashboard)`);
  console.log(`  Payments        : ${config.payments.provider}`);
});
startJobs();
