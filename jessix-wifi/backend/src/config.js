require('dotenv').config({ quiet: true });

const env = process.env;

function list(value) {
  return (value || '').split(',').map((s) => s.trim()).filter(Boolean);
}

const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.PORT || 4000),
  publicUrl: env.PUBLIC_URL || `http://localhost:${env.PORT || 4000}`,
  corsOrigins: list(env.CORS_ORIGINS || 'http://localhost:5173'),
  timezone: env.TZ || 'Africa/Kampala',
  databaseUrl: env.DATABASE_URL || 'postgres://jessix:jessix@localhost:5432/jessix',
  jwtSecret: env.JWT_SECRET || 'dev-only-secret',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '12h',
  admin: {
    name: env.ADMIN_NAME || 'Jessix Admin',
    email: env.ADMIN_EMAIL || 'admin@jessix.local',
    password: env.ADMIN_PASSWORD || 'ChangeMe123!',
  },
  payments: {
    provider: env.PAYMENT_PROVIDER || 'simulator',
    simulatorDelaySeconds: Number(env.SIMULATOR_DELAY_SECONDS ?? 5),
    flutterwave: {
      secretKey: env.FLW_SECRET_KEY || '',
      webhookHash: env.FLW_WEBHOOK_HASH || '',
      baseUrl: env.FLW_BASE_URL || 'https://api.flutterwave.com/v3',
    },
    defaultEmail: env.DEFAULT_CUSTOMER_EMAIL || 'customers@jessixwifi.com',
  },
  sms: {
    provider: env.SMS_PROVIDER || 'log',
    atUsername: env.AT_USERNAME || '',
    atApiKey: env.AT_API_KEY || '',
    atSenderId: env.AT_SENDER_ID || '',
  },
  acctInterimInterval: Number(env.ACCT_INTERIM_INTERVAL || 300),
};

if (config.env === 'production' && (!env.JWT_SECRET || env.JWT_SECRET.startsWith('change-me'))) {
  throw new Error('Set a strong JWT_SECRET before running in production.');
}

module.exports = config;
