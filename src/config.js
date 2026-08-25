import 'dotenv/config';

const required = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

export const config = {
  port: Number(process.env.PORT || 3000),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  aidaApiKey: process.env.AIDA_API_KEY || '',
  authTokenSecret: process.env.AUTH_TOKEN_SECRET || '',
  authTokenTtl: process.env.AUTH_TOKEN_TTL || '15m',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER || ''
};

export const validateProductionConfig = () => {
  [
    ['AIDA_API_KEY', config.aidaApiKey],
    ['AUTH_TOKEN_SECRET', config.authTokenSecret],
    ['SUPABASE_URL', config.supabaseUrl],
    ['SUPABASE_SECRET_KEY', config.supabaseSecretKey],
    ['TWILIO_ACCOUNT_SID', config.twilioAccountSid],
    ['TWILIO_AUTH_TOKEN', config.twilioAuthToken],
    ['TWILIO_PHONE_NUMBER', config.twilioPhoneNumber]
  ].forEach(([name, value]) => {
    if (!value) required(name);
  });
};
